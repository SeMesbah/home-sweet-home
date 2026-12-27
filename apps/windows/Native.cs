using System.Runtime.InteropServices;

namespace HomeSweetHome;

static class Native
{
    public const int AnyProcess = -1;
    public const int TrayMessage = 0x8000 + 1; // WM_APP + 1
    public const int DisplayChange = 0x7e;
    public const int LeftButtonUp = 0x202;
    public const int BalloonClicked = 0x405;

    [DllImport("user32.dll")]
    public static extern bool AllowSetForegroundWindow(int processId);

    [DllImport("user32.dll")]
    public static extern bool SetForegroundWindow(IntPtr window);

    [DllImport("user32.dll")]
    public static extern bool ShowWindow(IntPtr window, int command);

    [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
    static extern bool Shell_NotifyIcon(int message, ref NotifyIconData data);

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct NotifyIconData
    {
        public int Size;
        public IntPtr Window;
        public int Id, Flags, CallbackMessage;
        public IntPtr Icon;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string Tip;
        public int State, StateMask;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)] public string Info;
        public int Version;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 64)] public string InfoTitle;
        public int InfoFlags;
        public Guid Item;
        public IntPtr BalloonIcon;
    }

    static NotifyIconData For(IntPtr window) => new()
    {
        Size = Marshal.SizeOf<NotifyIconData>(), Window = window, Id = 1, Tip = "", Info = "", InfoTitle = "",
    };

    static string Cut(string text, int length) => text.Length < length ? text : text[..(length - 1)];

    /// A tray icon with a silent notification: WinForms' NotifyIcon always plays a sound.
    public static bool ShowNotice(IntPtr window, IntPtr icon, string title, string body)
    {
        const int add = 0, delete = 2;
        const int message = 0x1, hasIcon = 0x2, tip = 0x4, info = 0x10, showTip = 0x80;
        const int ownIcon = 0x4, noSound = 0x10, largeIcon = 0x20;
        var data = For(window);
        Shell_NotifyIcon(delete, ref data);
        data.Flags = message | hasIcon | tip | info | showTip;
        data.CallbackMessage = TrayMessage;
        data.Icon = data.BalloonIcon = icon;
        data.Tip = "Home Sweet Home";
        data.InfoTitle = Cut(title, 64);
        data.Info = Cut(body.Length > 0 ? body : " ", 256);
        data.InfoFlags = ownIcon | noSound | largeIcon;
        return Shell_NotifyIcon(add, ref data);
    }

    public static void CloseNotice(IntPtr window)
    {
        var data = For(window);
        Shell_NotifyIcon(2, ref data);
    }
}
