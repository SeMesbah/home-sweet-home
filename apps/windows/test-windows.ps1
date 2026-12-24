# For test.mjs: acts on the windows of one program that the test started, and measures it.
param([int]$Root, [ValidateSet('list', 'minimise', 'restore', 'clickNotice', 'closeFloating', 'resize', 'close', 'usage')] [string]$Do)

$all = Get-CimInstance Win32_Process
$ids = [System.Collections.Generic.HashSet[uint32]]::new()
[void]$ids.Add($Root)
do {
  $before = $ids.Count
  $all | Where-Object { $ids.Contains($_.ParentProcessId) } | ForEach-Object { [void]$ids.Add($_.ProcessId) }
} while ($ids.Count -ne $before)

if ($Do -eq 'usage') {
  $mine = Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Where-Object { $ids.Contains($_.IDProcess) }
  $cpu = (Get-Process -Id @($ids) -ErrorAction SilentlyContinue | Measure-Object CPU -Sum).Sum
  return @{ processes = @($mine).Count; cpuSeconds = $cpu
    privateMB = [math]::Round(($mine | Measure-Object WorkingSetPrivate -Sum).Sum / 1MB) } | ConvertTo-Json -Compress
}

Add-Type @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text;
public static class Windows {
  delegate bool Each(IntPtr window, IntPtr l);
  public struct Box { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] static extern bool EnumWindows(Each each, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint id);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window, int index);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out Box box);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int length);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr window, int command);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr window, int message, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);
  public class Info { public long handle; public string title; public bool topmost, tool, minimised; public int width, height; }
  public static List<Info> Of(HashSet<uint> ids) {
    var found = new List<Info>();
    EnumWindows((window, l) => {
      uint id; GetWindowThreadProcessId(window, out id);
      if (!ids.Contains(id) || !IsWindowVisible(window)) return true;
      var text = new StringBuilder(200); GetWindowText(window, text, 200);
      Box box; GetWindowRect(window, out box);
      var style = GetWindowLong(window, -20);
      found.Add(new Info { handle = window.ToInt64(), title = text.ToString(), topmost = (style & 8) != 0,
        tool = (style & 0x80) != 0, minimised = IsIconic(window), width = box.Right - box.Left, height = box.Bottom - box.Top });
      return true;
    }, IntPtr.Zero);
    return found;
  }
}
'@
$windows = [Windows]::Of($ids)
$main = $windows | Where-Object { -not $_.tool } | Select-Object -First 1
$floating = $windows | Where-Object { $_.tool } | Select-Object -First 1
switch ($Do) {
  'minimise' { [void][Windows]::ShowWindow($main.handle, 7) }
  'restore' { [void][Windows]::ShowWindow($main.handle, 4) }
  'clickNotice' { [void][Windows]::PostMessage($main.handle, 0x8001, 0, 0x405) }
  'closeFloating' { [void][Windows]::PostMessage($floating.handle, 0x10, 0, 0) }
  'resize' { [void][Windows]::SetWindowPos($main.handle, 0, 0, 0, 1000, 700, 0x16) }
  'close' { [void][Windows]::PostMessage($main.handle, 0x10, 0, 0) }
  'list' { ConvertTo-Json -Compress @($windows) }
}
