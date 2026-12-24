using Microsoft.Web.WebView2.WinForms;

namespace HomeSweetHome;

/// The small window with the timer. It stays on top, also while the main window is minimised.
sealed class FloatingWindow : Form
{
    public readonly WebView2 View = new() { Dock = DockStyle.Fill, AllowExternalDrop = false };

    public FloatingWindow(Icon icon, Size size, Point location)
    {
        Text = "Home Sweet Home";
        Icon = icon;
        FormBorderStyle = FormBorderStyle.SizableToolWindow;
        StartPosition = FormStartPosition.Manual;
        ClientSize = size;
        Location = location;
        ShowInTaskbar = false;
        TopMost = true;
        Controls.Add(View);
    }

    protected override bool ShowWithoutActivation => true;

    protected override void Dispose(bool disposing)
    {
        if (disposing) View.Dispose();
        base.Dispose(disposing);
    }
}
