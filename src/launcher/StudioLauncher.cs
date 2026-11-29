using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Threading;
using System.Windows.Forms;

namespace StudioApp
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            string appDir = AppDomain.CurrentDomain.BaseDirectory;
            Process serverProcess = null;

            try
            {
                // 1. Check if server is already running on port 3000
                if (!IsPortOpen("http://localhost:3000"))
                {
                    // Start Next.js server in the background without showing any console window
                    ProcessStartInfo serverPsi = new ProcessStartInfo
                    {
                        FileName = "cmd.exe",
                        Arguments = "/c npm start",
                        WorkingDirectory = appDir,
                        CreateNoWindow = true,
                        WindowStyle = ProcessWindowStyle.Hidden,
                        UseShellExecute = false
                    };

                    serverProcess = Process.Start(serverPsi);

                    // Wait until server is ready (up to 45 seconds)
                    int attempts = 0;
                    bool isReady = false;
                    while (attempts < 90)
                    {
                        Thread.Sleep(500);
                        if (IsPortOpen("http://localhost:3000"))
                        {
                            isReady = true;
                            break;
                        }
                        attempts++;
                    }

                    if (!isReady)
                    {
                        MessageBox.Show("Could not start local server on port 3000. Please check your project setup.", "Studio Warning", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                    }
                }

                // 2. Launch via Edge or Chrome in standalone App Mode
                string browserPath = null;
                string[] browserCandidates = new string[]
                {
                    @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
                    @"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
                    @"C:\Program Files\Google\Chrome\Application\chrome.exe",
                    @"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
                };

                foreach (string path in browserCandidates)
                {
                    if (File.Exists(path))
                    {
                        browserPath = path;
                        break;
                    }
                }

                string userDataDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "StudioAppProfile");

                // Kill any stale background browser processes holding StudioAppProfile so new window opens fresh
                try
                {
                    ProcessStartInfo killOldBrowser = new ProcessStartInfo
                    {
                        FileName = "cmd.exe",
                        Arguments = "/c wmic process where \"commandline like '%StudioAppProfile%' and name != 'wmic.exe'\" call terminate",
                        CreateNoWindow = true,
                        WindowStyle = ProcessWindowStyle.Hidden,
                        UseShellExecute = false
                    };
                    Process kp = Process.Start(killOldBrowser);
                    if (kp != null) kp.WaitForExit(2000);
                }
                catch { }

                try
                {
                    string cacheDir = Path.Combine(userDataDir, "Default", "Cache");
                    if (Directory.Exists(cacheDir))
                    {
                        Directory.Delete(cacheDir, true);
                    }
                    string codeCache = Path.Combine(userDataDir, "Default", "Code Cache");
                    if (Directory.Exists(codeCache))
                    {
                        Directory.Delete(codeCache, true);
                    }
                }
                catch { }

                ProcessStartInfo appPsi = new ProcessStartInfo
                {
                    FileName = (browserPath != null) ? browserPath : "explorer.exe",
                    Arguments = (browserPath != null)
                        ? string.Format("--app=http://localhost:3000 --disable-cache --disk-cache-size=1 --window-size=1440,900 --user-data-dir=\"{0}\"", userDataDir)
                        : "http://localhost:3000",
                    UseShellExecute = true
                };

                DateTime launchTime = DateTime.Now;
                Process appProcess = Process.Start(appPsi);
                if (appProcess != null && browserPath != null)
                {
                    appProcess.WaitForExit();
                    // If browser delegated to an existing instance and exited within 4 seconds, keep server running!
                    if ((DateTime.Now - launchTime).TotalSeconds < 4)
                    {
                        serverProcess = null;
                    }
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show("Error launching Studio: " + ex.Message, "Studio Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
            finally
            {
                // Cleanly kill the server process tree on window exit
                if (serverProcess != null && !serverProcess.HasExited)
                {
                    try
                    {
                        ProcessStartInfo killPsi = new ProcessStartInfo
                        {
                            FileName = "taskkill.exe",
                            Arguments = string.Format("/F /T /PID {0}", serverProcess.Id),
                            CreateNoWindow = true,
                            WindowStyle = ProcessWindowStyle.Hidden,
                            UseShellExecute = false
                        };
                        Process.Start(killPsi);
                    }
                    catch { }
                }
            }
        }

        static bool IsPortOpen(string url)
        {
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create(url);
                req.Timeout = 1000;
                req.Method = "GET";
                using (HttpWebResponse res = (HttpWebResponse)req.GetResponse())
                {
                    return res.StatusCode == HttpStatusCode.OK;
                }
            }
            catch
            {
                return false;
            }
        }
    }
}
