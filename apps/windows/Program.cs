using System.Security.Cryptography;
using System.Text;

namespace HomeSweetHome;

static class Program
{
    [STAThread]
    static void Main(string[] args)
    {
        // "--test <folder>" is for test.mjs: own data, window off screen, no dialog, no outside programs.
        var test = args is ["--test", var folder] ? Path.GetFullPath(folder) : null;
        var data = test ?? Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "HomeSweetHome");
        Directory.CreateDirectory(data);

        // One running program for each data folder. A second start only shows the first.
        var name = @"Local\HomeSweetHome-" + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(data)))[..16];
        using var show = new EventWaitHandle(false, EventResetMode.AutoReset, name, out var first);
        if (!first)
        {
            Native.AllowSetForegroundWindow(Native.AnyProcess);
            show.Set();
            return;
        }

        ApplicationConfiguration.Initialize();
        using var window = new MainWindow(data, test is not null);
        var wait = ThreadPool.RegisterWaitForSingleObject(show, (_, _) =>
        {
            if (window.IsHandleCreated) window.BeginInvoke(window.ComeToFront);
        }, null, Timeout.Infinite, false);
        Application.Run(window);
        wait.Unregister(null);
    }
}
