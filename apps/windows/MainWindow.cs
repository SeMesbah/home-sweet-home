using System.Diagnostics;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace HomeSweetHome;

sealed class MainWindow : Form
{
    // No throttling when minimised or covered, and no name on the internet can be looked up.
    const string BrowserArguments =
        "--disable-background-timer-throttling --disable-renderer-backgrounding " +
        "--disable-backgrounding-occluded-windows " +
        "--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling,msSmartScreenProtection " +
        "--disable-background-networking --no-proxy-server --host-resolver-rules=\"MAP * ~NOTFOUND\"";

    static readonly Color Night = Color.FromArgb(0x1b, 0x0c, 0x1c);

    readonly string data;
    readonly bool test;
    readonly WebView2 view = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Night, AllowExternalDrop = false };
    readonly string placeFile;
    /// The house covers the whole screen, title bar and taskbar included. Then these say what it was before.
    bool full;
    Rectangle small;
    FormWindowState smallState;
    FloatingWindow? floating;

    /// <summary>Of the window when it is not maximised.</summary>
    record Place(int X, int Y, int Width, int Height);

    public MainWindow(string data, bool test)
    {
        this.data = data;
        this.test = test;
        placeFile = Path.Combine(data, "window.json");
        Text = "Home Sweet Home";
        BackColor = Night;
        Icon = new Icon(typeof(MainWindow).Assembly.GetManifestResourceStream("icon.ico")!);
        Controls.Add(view);
        RestorePlace();
    }

    protected override bool ShowWithoutActivation => test;

    protected override CreateParams CreateParams
    {
        get
        {
            const int systemMenu = 0x80000, minimiseBox = 0x20000;
            var window = base.CreateParams;
            // Without a title bar WinForms drops these, and a click on the taskbar could not minimise.
            if (full) window.Style |= systemMenu | minimiseBox;
            return window;
        }
    }

    void Note(string line)
    {
        if (test) File.AppendAllText(Path.Combine(data, "log.txt"), line + "\n");
    }

    void RestorePlace()
    {
        var scale = DeviceDpi / 96.0;
        var screen = Screen.PrimaryScreen!.WorkingArea;
        MinimumSize = new Size((int)(420 * scale), (int)(480 * scale));
        Size = new Size(
            Math.Min((int)(1200 * scale), screen.Width), Math.Min((int)(800 * scale), screen.Height));
        StartPosition = FormStartPosition.Manual;
        Location = new Point(screen.X + (screen.Width - Width) / 2, screen.Y + (screen.Height - Height) / 2);
        try
        {
            var place = JsonSerializer.Deserialize<Place>(File.ReadAllText(placeFile))!;
            var bounds = new Rectangle(place.X, place.Y, place.Width, place.Height);
            Size = bounds.Size;
            // Not where a screen used to be.
            if (Screen.AllScreens.Any(s => s.WorkingArea.IntersectsWith(bounds))) Location = bounds.Location;
        }
        catch (Exception e) when (e is IOException or JsonException) { }

        if (test) Location = new Point(-20000, -20000);
        // The house always opens on the whole screen. F or the menu bring the title bar back.
        FillScreen(true);
        if (!test) smallState = FormWindowState.Maximized;
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        var bounds = full ? small : WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
        File.WriteAllText(placeFile, JsonSerializer.Serialize(
            new Place(bounds.X, bounds.Y, bounds.Width, bounds.Height)));
        Native.CloseNotice(Handle);
        floating?.Close();
        base.OnFormClosing(e);
    }

    public void ComeToFront()
    {
        Note("front");
        if (test) return;
        if (WindowState == FormWindowState.Minimized) Native.ShowWindow(Handle, 9);
        Activate();
        Native.SetForegroundWindow(Handle);
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == Native.TrayMessage)
        {
            var what = (int)(m.LParam.ToInt64() & 0xffff);
            if (what is Native.LeftButtonUp or Native.BalloonClicked)
            {
                Native.CloseNotice(Handle);
                ComeToFront();
            }
        }
        base.WndProc(ref m);
        if (m.Msg == Native.DisplayChange) CoverSoon();
    }

    protected override void OnResize(EventArgs e)
    {
        base.OnResize(e);
        CoverSoon();
    }

    protected override async void OnLoad(EventArgs e)
    {
        base.OnLoad(e);
        try
        {
            await Start();
        }
        catch (WebView2RuntimeNotFoundException)
        {
            MessageBox.Show(
                "Home Sweet Home needs the Microsoft Edge WebView2 Runtime, which is not installed.",
                Text, MessageBoxButtons.OK, MessageBoxIcon.Information);
            Close();
        }
    }

    async Task Start()
    {
        var options = new CoreWebView2EnvironmentOptions(BrowserArguments)
        {
            IsCustomCrashReportingEnabled = true, // no crash reports to Microsoft
            EnableTrackingPrevention = false,
        };
        var environment = await CoreWebView2Environment.CreateAsync(
            null, Path.Combine(data, "WebView2"), options);
        await view.EnsureCoreWebView2Async(environment);
        var web = view.CoreWebView2;
        ActiveControl = view; // So that keys work before the first click.
        Restrict(web);
        web.WebMessageReceived += (_, e) => Hear(e);
        web.DocumentTitleChanged += (_, _) => Text = web.DocumentTitle;
        web.DOMContentLoaded += (_, _) => TellScreen();
        // A page that loads again knows nothing of the old floating window.
        web.ContentLoading += (_, _) => floating?.Close();
        web.NewWindowRequested += async (_, e) =>
        {
            // The page's floating window (Document Picture-in-Picture). WebView2 alone would open an
            // ordinary window that does not stay on top, so the program brings its own.
            if (e.Uri != "about:blank" || !e.IsUserInitiated) return;
            var deferral = e.GetDeferral();
            e.Handled = true;
            try
            {
                await Float(environment, e);
            }
            catch (Exception) when (floating is null)
            {
                // Closed again before it was ready.
            }
            finally
            {
                deferral.Complete();
            }
        };
        web.ProcessFailed += (_, e) =>
        {
            Note($"failed {e.ProcessFailedKind} {e.Reason} {e.ExitCode} {e.ProcessDescription}");
            if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) web.Reload();
            if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) Close();
        };

        await web.AddScriptToExecuteOnDocumentCreatedAsync(
            "Object.defineProperty(window, 'sweetHome', { value: Object.freeze({ " +
            "holdsWindow: true, post: (message) => window.chrome.webview.postMessage(String(message)) }) });");
        web.Navigate(Pages.Origin + "/index.html");
    }

    async Task Float(CoreWebView2Environment environment, CoreWebView2NewWindowRequestedEventArgs e)
    {
        floating?.Close();
        var features = e.WindowFeatures;
        var scale = DeviceDpi / 96.0;
        var size = features.HasSize
            ? new Size((int)(features.Width * scale), (int)(features.Height * scale))
            : new Size((int)(320 * scale), (int)(340 * scale));
        var area = Screen.FromControl(this).WorkingArea;
        var window = new FloatingWindow(Icon!, size, test
            ? new Point(-20000, -18000)
            : new Point(area.Right - size.Width - 40, area.Bottom - size.Height - 80));
        floating = window;
        window.FormClosed += (_, _) =>
        {
            if (floating == window) floating = null;
        };
        window.Show();
        await window.View.EnsureCoreWebView2Async(environment);
        var web = window.View.CoreWebView2;
        Restrict(web);
        web.DocumentTitleChanged += (_, _) => window.Text = web.DocumentTitle;
        web.WindowCloseRequested += (_, _) => window.Close();
        e.NewWindow = web;
        Note($"floating {window.TopMost} {size.Width}x{size.Height}");
    }

    /// What holds for every page the program shows.
    void Restrict(CoreWebView2 web)
    {
        var settings = web.Settings;
        settings.AreDevToolsEnabled = false;
        settings.AreDefaultContextMenusEnabled = false;
        settings.AreBrowserAcceleratorKeysEnabled = false;
        settings.AreHostObjectsAllowed = false;
        settings.IsStatusBarEnabled = false;
        settings.IsPasswordAutosaveEnabled = false;
        settings.IsGeneralAutofillEnabled = false;
        settings.IsSwipeNavigationEnabled = false;
        settings.IsReputationCheckingRequired = false; // SmartScreen

        web.AddWebResourceRequestedFilter(Pages.Origin + "/*", CoreWebView2WebResourceContext.All);
        web.WebResourceRequested += (_, e) => Pages.Answer(web, e);
        web.PermissionRequested += (_, e) => e.State = CoreWebView2PermissionState.Deny;
        web.DownloadStarting += (_, e) => e.Cancel = true;

        web.NavigationStarting += (_, e) =>
        {
            if (IsOurs(e.Uri) || e.Uri == "about:blank") return;
            e.Cancel = true;
            Note("refused " + e.Uri);
            if (e.IsUserInitiated) OpenOutside(e.Uri);
        };
        web.NewWindowRequested += (_, e) =>
        {
            if (e.Uri == "about:blank") return;
            e.Handled = true;
            Note("new window " + e.Uri);
            if (e.IsUserInitiated) OpenOutside(e.Uri);
        };
        web.LaunchingExternalUriScheme += (_, e) =>
        {
            e.Cancel = true;
            if (e.IsUserInitiated) OpenOutside(e.Uri);
        };
    }

    static bool IsOurs(string uri) => uri.StartsWith(Pages.Origin + "/", StringComparison.Ordinal);

    /// Links leave the window only for the real browser or the phone program.
    void OpenOutside(string uri)
    {
        if (!Uri.TryCreate(uri, UriKind.Absolute, out var address) || IsOurs(uri)) return;
        if (address.Scheme != Uri.UriSchemeHttps && address.Scheme != "tel") return;
        Note("outside " + address.AbsoluteUri);
        if (test) return;
        try
        {
            Process.Start(new ProcessStartInfo(address.AbsoluteUri) { UseShellExecute = true })?.Dispose();
        }
        catch (System.ComponentModel.Win32Exception)
        {
            // No program for phone numbers: the number stays readable on the page.
        }
    }

    void FillScreen(bool fill)
    {
        if (fill == full) return;
        if (fill)
        {
            var screen = WholeScreen();
            small = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            smallState = WindowState;
            full = true;
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = screen;
        }
        else
        {
            full = false;
            FormBorderStyle = FormBorderStyle.Sizable;
            Bounds = small;
            WindowState = smallState;
        }
        TellScreen();
    }

    Rectangle WholeScreen()
    {
        var screen = Screen.FromRectangle(Bounds).Bounds;
        return test ? new Rectangle(Location, screen.Size) : screen;
    }

    /// Another screen, another resolution: the house grows or shrinks with it.
    void CoverSoon()
    {
        if (!full || !IsHandleCreated || WindowState != FormWindowState.Normal || Bounds == WholeScreen()) return;
        BeginInvoke(() =>
        {
            if (full && WindowState == FormWindowState.Normal) Bounds = WholeScreen();
        });
    }

    /// The page cannot see what the window does, so it hears of it.
    void TellScreen() => _ = view.CoreWebView2?.ExecuteScriptAsync(
        $"dispatchEvent(new CustomEvent('sweethome:screen', {{ detail: {(full ? "true" : "false")} }}))");

    void Hear(CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (!IsOurs(e.Source)) return;
        try
        {
            using var json = JsonDocument.Parse(e.TryGetWebMessageAsString());
            var message = json.RootElement;
            string Get(string name) => message.GetProperty(name).GetString()!;
            switch (Get("type"))
            {
                case "session":
                    // The browser arguments already keep the page awake, so there is nothing to do.
                    Note("session " + message.GetProperty("session").GetRawText());
                    break;
                case "alert":
                    var shown = Native.ShowNotice(Handle, Icon!.Handle, Get("title"), Get("body"));
                    Note($"alert {shown} {Get("title")}");
                    break;
                case "closeAlert":
                    Native.CloseNotice(Handle);
                    Note("closeAlert");
                    break;
                case "window":
                    var change = Get("change");
                    // Not from inside the event, which a closing window would cut off.
                    BeginInvoke(() =>
                    {
                        if (change == "fullScreen") FillScreen(!full);
                        else if (change == "minimise") WindowState = FormWindowState.Minimized;
                        else if (change == "close") Close();
                    });
                    break;
                case "save":
                    var name = PlainName(Get("name"));
                    var content = Get("content");
                    // Not from inside the event: a dialog here would block the page's process.
                    BeginInvoke(() => Save(name, content));
                    break;
            }
        }
        catch (Exception error) when (
            error is JsonException or ArgumentException or InvalidOperationException or KeyNotFoundException)
        {
            Note("ignored message");
        }
    }

    /// No folders, no odd characters, and only the two kinds of file that the page writes.
    static string PlainName(string name)
    {
        var plain = new string(name.Where(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_' or '.' or ' ').ToArray())
            .Trim(' ', '.');
        var extension = Path.GetExtension(plain).ToLowerInvariant();
        var stem = Path.GetFileNameWithoutExtension(plain);
        if (stem.Length == 0 || stem.Length > 100) stem = "home-sweet-home";
        return stem + (extension is ".json" or ".csv" ? extension : ".txt");
    }

    void Save(string name, string content)
    {
        var path = Path.Combine(data, name);
        if (!test)
        {
            var extension = Path.GetExtension(name)[1..];
            using var dialog = new SaveFileDialog
            {
                FileName = name,
                DefaultExt = extension,
                Filter = $"{extension.ToUpperInvariant()} file|*.{extension}|All files|*.*",
            };
            if (dialog.ShowDialog(this) != DialogResult.OK) return;
            path = dialog.FileName;
        }
        try
        {
            File.WriteAllText(path, content);
            Note("saved " + name);
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        {
            MessageBox.Show(this, "The file could not be saved. " + error.Message, "Home Sweet Home",
                MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }
}
