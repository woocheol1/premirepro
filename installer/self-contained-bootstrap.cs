using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Windows.Forms;

internal sealed class SegmentStream : Stream
{
    private readonly Stream inner;
    private readonly long start;
    private readonly long length;
    private long position;

    internal SegmentStream(Stream inner, long start, long length)
    {
        this.inner = inner;
        this.start = start;
        this.length = length;
        position = 0;
    }

    public override bool CanRead { get { return true; } }
    public override bool CanSeek { get { return true; } }
    public override bool CanWrite { get { return false; } }
    public override long Length { get { return length; } }
    public override long Position { get { return position; } set { Seek(value, SeekOrigin.Begin); } }
    public override void Flush() { }

    public override int Read(byte[] buffer, int offset, int count)
    {
        long remaining = length - position;
        if (remaining <= 0) return 0;
        int allowed = (int)Math.Min(count, remaining);
        inner.Position = start + position;
        int read = inner.Read(buffer, offset, allowed);
        position += read;
        return read;
    }

    public override long Seek(long offset, SeekOrigin origin)
    {
        long target = origin == SeekOrigin.Begin ? offset : origin == SeekOrigin.Current ? position + offset : length + offset;
        if (target < 0 || target > length) throw new IOException("Payload seek escaped its archive segment.");
        position = target;
        return position;
    }

    public override void SetLength(long value) { throw new NotSupportedException(); }
    public override void Write(byte[] buffer, int offset, int count) { throw new NotSupportedException(); }
}

internal sealed class BootstrapForm : Form
{
    private const int FooterBytes = 24;
    private static readonly byte[] Magic = Encoding.ASCII.GetBytes("TFAPACK1");
    private readonly Label status;
    private readonly ProgressBar progress;

    internal BootstrapForm()
    {
        Text = "TF agent offline setup";
        Width = 620;
        Height = 180;
        StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = false;
        ControlBox = false;
        Font = new Font("Segoe UI", 10F);

        status = new Label { Left = 28, Top = 28, Width = 545, Height = 48, Text = "Preparing the bundled offline runtime..." };
        progress = new ProgressBar { Left = 28, Top = 86, Width = 545, Height = 24, Minimum = 0, Maximum = 1000 };
        Controls.Add(status);
        Controls.Add(progress);
    }

    private void UpdateProgress(string message, long completed, long total)
    {
        status.Text = message;
        progress.Value = total <= 0 ? 0 : (int)Math.Min(1000, completed * 1000L / total);
        Application.DoEvents();
    }

    private static long[] ReadFooter(FileStream executable)
    {
        if (executable.Length < FooterBytes) throw new InvalidDataException("Installer payload footer is missing.");
        executable.Position = executable.Length - FooterBytes;
        using (BinaryReader reader = new BinaryReader(executable, Encoding.ASCII, true))
        {
            byte[] magic = reader.ReadBytes(Magic.Length);
            if (Encoding.ASCII.GetString(magic) != "TFAPACK1") throw new InvalidDataException("Installer payload signature is invalid.");
            long offset = reader.ReadInt64();
            long length = reader.ReadInt64();
            if (offset <= 0 || length <= 0 || offset + length != executable.Length - FooterBytes)
                throw new InvalidDataException("Installer payload bounds are invalid.");
            return new[] { offset, length };
        }
    }

    private void ExtractPayload(string destination)
    {
        string executablePath = Application.ExecutablePath;
        using (FileStream executable = new FileStream(executablePath, FileMode.Open, FileAccess.Read, FileShare.Read))
        {
            long[] bounds = ReadFooter(executable);
            using (SegmentStream segment = new SegmentStream(executable, bounds[0], bounds[1]))
            using (ZipArchive archive = new ZipArchive(segment, ZipArchiveMode.Read, false))
            {
                long total = 0;
                foreach (ZipArchiveEntry entry in archive.Entries) total += entry.Length;
                long completed = 0;
                byte[] buffer = new byte[1024 * 1024];
                string destinationPrefix = Path.GetFullPath(destination).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;

                foreach (ZipArchiveEntry entry in archive.Entries)
                {
                    string target = Path.GetFullPath(Path.Combine(destination, entry.FullName.Replace('/', Path.DirectorySeparatorChar)));
                    if (!target.StartsWith(destinationPrefix, StringComparison.OrdinalIgnoreCase))
                        throw new InvalidDataException("Archive entry escaped the extraction directory: " + entry.FullName);
                    if (String.IsNullOrEmpty(entry.Name))
                    {
                        Directory.CreateDirectory(target);
                        continue;
                    }
                    Directory.CreateDirectory(Path.GetDirectoryName(target));
                    UpdateProgress("Extracting offline runtime: " + entry.FullName, completed, total);
                    using (Stream input = entry.Open())
                    using (FileStream output = new FileStream(target, FileMode.Create, FileAccess.Write, FileShare.None))
                    {
                        int read;
                        while ((read = input.Read(buffer, 0, buffer.Length)) > 0)
                        {
                            output.Write(buffer, 0, read);
                            completed += read;
                            UpdateProgress("Extracting offline runtime: " + entry.FullName, completed, total);
                        }
                    }
                }
            }
        }
    }

    private static string QuoteArgument(string value)
    {
        if (String.IsNullOrEmpty(value)) return "\"\"";
        if (value.IndexOfAny(new[] { ' ', '\t', '\"' }) < 0) return value;
        return "\"" + value.Replace("\\", "\\\\").Replace("\"", "\\\"") + "\"";
    }

    internal void RunInstaller(string[] forwardedArguments)
    {
        string extractionRoot = Path.Combine(Path.GetTempPath(), "TF-agent-self-contained-" + Guid.NewGuid().ToString("N"));
        try
        {
            Directory.CreateDirectory(extractionRoot);
            ExtractPayload(extractionRoot);
            string setup = Path.Combine(extractionRoot, "TF-agent-core-setup.exe");
            string pack = Path.Combine(extractionRoot, "optional-runtime-pack");
            if (!File.Exists(setup) || !File.Exists(Path.Combine(pack, "manifest.json")))
                throw new FileNotFoundException("Extracted installer or runtime manifest is missing.");

            UpdateProgress("Opening TF agent setup...", 1000, 1000);
            Hide();
            string arguments = "/RUNTIMEPACK=\"" + pack + "\"";
            foreach (string argument in forwardedArguments)
                arguments += " " + QuoteArgument(argument);
            ProcessStartInfo startInfo = new ProcessStartInfo(setup, arguments);
            startInfo.UseShellExecute = true;
            using (Process process = Process.Start(startInfo))
            {
                while (!process.WaitForExit(250)) Application.DoEvents();
                if (process.ExitCode != 0) throw new InvalidOperationException("TF agent setup failed with exit code " + process.ExitCode + ".");
            }
        }
        finally
        {
            if (Directory.Exists(extractionRoot))
            {
                try { Directory.Delete(extractionRoot, true); }
                catch { }
            }
        }
    }
}

internal static class Program
{
    [STAThread]
    private static void Main(string[] args)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        BootstrapForm form = new BootstrapForm();
        form.Shown += delegate
        {
            try { form.RunInstaller(args); form.Close(); }
            catch (Exception error)
            {
                MessageBox.Show(error.Message, "TF agent setup failed", MessageBoxButtons.OK, MessageBoxIcon.Error);
                form.Close();
                Environment.ExitCode = 1;
            }
        };
        Application.Run(form);
    }
}
