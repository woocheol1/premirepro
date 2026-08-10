[CmdletBinding()]
param(
  [int] $TimeoutMs = 5000
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public static class PremiereRevealNative {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT {
    public int Left;
    public int Top;
    public int Right;
    public int Bottom;
  }

  [DllImport("user32.dll")]
  public static extern bool SetForegroundWindow(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);

  [DllImport("user32.dll")]
  public static extern IntPtr GetForegroundWindow();

  [DllImport("user32.dll")]
  public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);

  [DllImport("user32.dll")]
  public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);

  [DllImport("user32.dll")]
  public static extern bool SetCursorPos(int x, int y);

  [DllImport("user32.dll")]
  public static extern void mouse_event(uint flags, uint dx, uint dy, uint data, UIntPtr extraInfo);

  [DllImport("user32.dll")]
  public static extern void keybd_event(byte virtualKey, byte scanCode, uint flags, UIntPtr extraInfo);
}
"@

function Send-KeyChord {
  param([byte[]] $Keys)

  foreach ($key in $Keys) {
    [PremiereRevealNative]::keybd_event($key, 0, 0, [UIntPtr]::Zero)
  }
  for ($index = $Keys.Length - 1; $index -ge 0; $index -= 1) {
    [PremiereRevealNative]::keybd_event($Keys[$index], 0, 2, [UIntPtr]::Zero)
  }
}

function Send-ExtendedKey {
  param([byte] $Key)

  [PremiereRevealNative]::keybd_event($Key, 0, 1, [UIntPtr]::Zero)
  [PremiereRevealNative]::keybd_event($Key, 0, 3, [UIntPtr]::Zero)
  Start-Sleep -Milliseconds 100
}

function Test-PremiereForeground {
  param([int] $ProcessId)

  [uint32] $foregroundProcessId = 0
  $foregroundWindow = [PremiereRevealNative]::GetForegroundWindow()
  if ($foregroundWindow -eq [IntPtr]::Zero) {
    return $false
  }
  [void][PremiereRevealNative]::GetWindowThreadProcessId($foregroundWindow, [ref] $foregroundProcessId)
  return $foregroundProcessId -eq $ProcessId
}

$premiere = Get-Process -Name "Adobe Premiere Pro" -ErrorAction SilentlyContinue |
  Where-Object { $_.MainWindowHandle -ne 0 } |
  Sort-Object StartTime -Descending |
  Select-Object -First 1

if (!$premiere) {
  throw "A running Premiere Pro window was not found."
}

[void][PremiereRevealNative]::ShowWindowAsync($premiere.MainWindowHandle, 9)
$focusDeadline = [DateTime]::UtcNow.AddMilliseconds(1500)
do {
  [void][PremiereRevealNative]::SetForegroundWindow($premiere.MainWindowHandle)
  Start-Sleep -Milliseconds 80
} while (!(Test-PremiereForeground -ProcessId $premiere.Id) -and [DateTime]::UtcNow -lt $focusDeadline)

if (!(Test-PremiereForeground -ProcessId $premiere.Id)) {
  throw "Premiere Pro could not be brought to the foreground."
}

# Focus the Source Monitor with Premiere's default panel shortcut. Premiere does
# not open this panel's context menu for Shift+F10, so right-click a stable point
# inside the focused panel and choose the third enabled command.
Send-KeyChord -Keys @(0x10, 0x32)
Start-Sleep -Milliseconds 450
$windowRect = New-Object PremiereRevealNative+RECT
if (![PremiereRevealNative]::GetWindowRect($premiere.MainWindowHandle, [ref] $windowRect)) {
  throw "Premiere Pro window bounds could not be read."
}
$menuX = [int] ($windowRect.Left + (($windowRect.Right - $windowRect.Left) * 0.32))
$menuY = [int] ($windowRect.Top + (($windowRect.Bottom - $windowRect.Top) * 0.48))
[void][PremiereRevealNative]::SetCursorPos($menuX, $menuY)
[PremiereRevealNative]::mouse_event(8, 0, 0, 0, [UIntPtr]::Zero)
[PremiereRevealNative]::mouse_event(16, 0, 0, 0, [UIntPtr]::Zero)
Start-Sleep -Milliseconds ([Math]::Min([Math]::Max(350, $TimeoutMs / 10), 700))
[void][PremiereRevealNative]::SetCursorPos($windowRect.Right - 20, $windowRect.Top + 20)
Send-ExtendedKey -Key 0x24
Send-ExtendedKey -Key 0x28
Send-ExtendedKey -Key 0x28
Send-KeyChord -Keys @(0x0D)

Start-Sleep -Milliseconds 350
[pscustomobject]@{
  ok = $true
  revealed = $true
  command = "Reveal in Project"
  processId = $premiere.Id
} | ConvertTo-Json -Compress
