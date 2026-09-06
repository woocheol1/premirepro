param(
  [Parameter(Mandatory = $true)]
  [int] $ParentPid,

  [switch] $ProbeOnly,

  [string] $SignalPath = "",

  [string] $StatusPath = ""
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Windows.Forms
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Write-JsonFile {
  param([string] $Path, [object] $Value)
  if ([string]::IsNullOrWhiteSpace($Path)) { return }
  $directory = [System.IO.Path]::GetDirectoryName($Path)
  if ($directory -and !(Test-Path -LiteralPath $directory)) {
    [System.IO.Directory]::CreateDirectory($directory) | Out-Null
  }
  [System.IO.File]::WriteAllText($Path, ($Value | ConvertTo-Json -Compress), $utf8NoBom)
}

$source = @"
using System;
using System.Collections.Concurrent;
using System.ComponentModel;
using System.Diagnostics;
using System.Runtime.InteropServices;

public static class TFAgentPresetHotkey {
    public const int WH_KEYBOARD_LL = 13;
    public const int VK_SPACE = 0x20;
    public const int VK_CONTROL = 0x11;
    private const int WM_KEYDOWN = 0x0100;
    private const int WM_KEYUP = 0x0101;
    private const int WM_SYSKEYDOWN = 0x0104;
    private const int WM_SYSKEYUP = 0x0105;

    private delegate IntPtr HookProc(int code, IntPtr message, IntPtr data);
    private static readonly HookProc Callback = HandleKeyboard;
    private static readonly ConcurrentQueue<string> Signals = new ConcurrentQueue<string>();
    private static IntPtr hook = IntPtr.Zero;
    private static bool spaceCaptured;

    [StructLayout(LayoutKind.Sequential)]
    private struct KeyboardData {
        public uint vkCode;
        public uint scanCode;
        public uint flags;
        public uint time;
        public UIntPtr extraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct Point { public int X; public int Y; }

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SetWindowsHookEx(int hookId, HookProc callback, IntPtr module, uint threadId);
    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool UnhookWindowsHookEx(IntPtr hookHandle);
    [DllImport("user32.dll")]
    public static extern IntPtr CallNextHookEx(IntPtr hookHandle, int code, IntPtr message, IntPtr data);
    [DllImport("user32.dll")]
    private static extern short GetAsyncKeyState(int key);
    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr window, out uint processId);
    [DllImport("user32.dll")]
    private static extern bool GetCursorPos(out Point point);
    [DllImport("kernel32.dll", CharSet = CharSet.Auto)]
    private static extern IntPtr GetModuleHandle(string moduleName);

    public static void Start() {
        if (hook != IntPtr.Zero) return;
        hook = SetWindowsHookEx(WH_KEYBOARD_LL, Callback, GetModuleHandle(null), 0);
        if (hook == IntPtr.Zero) throw new Win32Exception(Marshal.GetLastWin32Error());
    }

    public static void Stop() {
        if (hook == IntPtr.Zero) return;
        UnhookWindowsHookEx(hook);
        hook = IntPtr.Zero;
        spaceCaptured = false;
    }

    public static bool TryRead(out string signal) { return Signals.TryDequeue(out signal); }

    private static bool ControlHeld() {
        return (GetAsyncKeyState(VK_CONTROL) & 0x8000) != 0;
    }

    private static bool PremiereForeground() {
        uint processId;
        GetWindowThreadProcessId(GetForegroundWindow(), out processId);
        if (processId == 0) return false;
        try {
            return Process.GetProcessById((int)processId).ProcessName.StartsWith(
                "Adobe Premiere Pro", StringComparison.OrdinalIgnoreCase);
        } catch { return false; }
    }

    private static IntPtr HandleKeyboard(int code, IntPtr message, IntPtr data) {
        if (code >= 0) {
            KeyboardData keyboard = (KeyboardData)Marshal.PtrToStructure(data, typeof(KeyboardData));
            int kind = message.ToInt32();
            bool down = kind == WM_KEYDOWN || kind == WM_SYSKEYDOWN;
            bool up = kind == WM_KEYUP || kind == WM_SYSKEYUP;
            if (keyboard.vkCode == VK_SPACE) {
                if (up && spaceCaptured) {
                    spaceCaptured = false;
                    return new IntPtr(1);
                }
                if (down && spaceCaptured) return new IntPtr(1);
                if (down && ControlHeld() && PremiereForeground()) {
                    Point point;
                    GetCursorPos(out point);
                    Signals.Enqueue(point.X.ToString() + "," + point.Y.ToString());
                    spaceCaptured = true;
                    return new IntPtr(1);
                }
            }
        }
        return CallNextHookEx(hook, code, message, data);
    }
}
"@

Add-Type -TypeDefinition $source -Language CSharp
[TFAgentPresetHotkey]::Start()

try {
  [Console]::Out.WriteLine('{"type":"ready"}')
  [Console]::Out.Flush()
  Write-JsonFile $StatusPath ([ordered]@{
    stage = "ready"
    message = "Ctrl+Space"
    processId = $PID
    updatedAt = [DateTime]::UtcNow.ToString("o")
  })
  if ($ProbeOnly) { return }
  while (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue) {
    [System.Windows.Forms.Application]::DoEvents()
    $signal = ""
    while ([TFAgentPresetHotkey]::TryRead([ref] $signal)) {
      $parts = $signal.Split(',')
      $payload = [ordered]@{
        type = "open"
        requestId = [guid]::NewGuid().ToString("N")
        screenX = [int]$parts[0]
        screenY = [int]$parts[1]
      }
      Write-JsonFile $SignalPath $payload
      [Console]::Out.WriteLine(($payload | ConvertTo-Json -Compress))
      [Console]::Out.Flush()
      $signal = ""
    }
    Start-Sleep -Milliseconds 20
  }
} finally {
  [TFAgentPresetHotkey]::Stop()
  Write-JsonFile $StatusPath ([ordered]@{
    stage = "stopped"
    message = ""
    processId = $PID
    updatedAt = [DateTime]::UtcNow.ToString("o")
  })
}
