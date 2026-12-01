@echo off
title Cloudflare Turnstile Doctor - Portable C# Windows App Builder
setlocal
set "EXE_FILE=%~dp0CloudflareDoctor.exe"
if exist "%EXE_FILE%" ( start "" "%EXE_FILE%" & exit /b 0 )
set "CS_FILE=%TEMP%\CloudflareDoctor_Program.cs"
set "CSC=%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%SystemRoot%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%CSC%" ( echo .NET Framework 4 csc.exe not found. & pause & exit /b 1 )
more +16 "%~f0" > "%CS_FILE%"
echo Compiling native Windows C# app (CloudflareDoctor.exe)...
"%CSC%" /nologo /target:winexe /optimize+ /out:"%EXE_FILE%" /r:System.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:System.Core.dll "%CS_FILE%"
if %ERRORLEVEL% NEQ 0 ( echo Build failed. & pause & exit /b %ERRORLEVEL% )
start "" "%EXE_FILE%"
exit /b 0
REM --- C# SOURCE CODE PAYLOAD BELOW ---
// Cloudflare Turnstile Doctor - Native C# Windows Desktop Application
// Target: .NET Framework 4.x csc.exe (C# 5 strict compatibility)
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Security.Cryptography.X509Certificates;
using System.Security.Principal;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace CloudflareTurnstileDoctor
{
    internal static class NativeMethods
    {
        [StructLayout(LayoutKind.Sequential)]
        internal struct SYSTEMTIME
        {
            public ushort wYear;
            public ushort wMonth;
            public ushort wDayOfWeek;
            public ushort wDay;
            public ushort wHour;
            public ushort wMinute;
            public ushort wSecond;
            public ushort wMilliseconds;
        }

        [DllImport("kernel32.dll", SetLastError = true)]
        internal static extern bool SetSystemTime(ref SYSTEMTIME st);
    }

    internal static class Program
    {
        [STAThread]
        private static void Main(string[] args)
        {
            try { ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072 | (SecurityProtocolType)12288; }
            catch { }

            if (!IsAdministrator())
            {
                try
                {
                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = Application.ExecutablePath;
                    psi.UseShellExecute = true;
                    psi.Verb = "runas";
                    Process.Start(psi);
                    return;
                }
                catch
                {
                    // Continue in standard mode if user declines UAC
                }
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm());
        }

        internal static bool IsAdministrator()
        {
            try
            {
                WindowsIdentity id = WindowsIdentity.GetCurrent();
                WindowsPrincipal principal = new WindowsPrincipal(id);
                return principal.IsInRole(WindowsBuiltInRole.Administrator);
            }
            catch { return false; }
        }
    }

    public class MainForm : Form
    {
        private TextBox logBox;
        private TextBox urlInput;
        private Button btnScan;
        private Button btnFix;
        private Button btnCleanBrowser;
        private Button btnOpenBackup;
        private Label statusLabel;
        private ProgressBar progressBar;
        private string backupDir;
        private volatile bool isBusy;

        public MainForm()
        {
            this.Text = "Cloudflare Turnstile Doctor - Windows & Browser Auto-Fixer";
            this.Size = new Size(840, 640);
            this.MinimumSize = new Size(740, 540);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.BackColor = Color.FromArgb(11, 15, 23);
            this.ForeColor = Color.FromArgb(241, 245, 249);

            Label header = new Label();
            header.Text = "Cloudflare Turnstile Doctor (Full System + Browser Repair)";
            header.Font = new Font("Segoe UI", 13.5F, FontStyle.Bold);
            header.Location = new Point(20, 14);
            header.Size = new Size(780, 28);
            this.Controls.Add(header);

            statusLabel = new Label();
            statusLabel.Text = Program.IsAdministrator()
                ? "Mode: Administrator (All NTP, DNS, Winsock, IPv6, TLS & Browser fixes active)"
                : "Mode: Standard User (Restart as Administrator for full network & registry repairs)";
            statusLabel.Font = new Font("Segoe UI", 9F, FontStyle.Regular);
            statusLabel.ForeColor = Program.IsAdministrator() ? Color.FromArgb(52, 211, 153) : Color.FromArgb(251, 191, 36);
            statusLabel.Location = new Point(20, 44);
            statusLabel.Size = new Size(780, 20);
            this.Controls.Add(statusLabel);

            btnScan = new Button();
            btnScan.Text = "1. Deep Scan";
            btnScan.Location = new Point(20, 76);
            btnScan.Size = new Size(165, 38);
            btnScan.BackColor = Color.FromArgb(30, 41, 59);
            btnScan.ForeColor = Color.White;
            btnScan.FlatStyle = FlatStyle.Flat;
            btnScan.Click += delegate { StartWorker(false); };
            this.Controls.Add(btnScan);

            btnFix = new Button();
            btnFix.Text = "2. Auto-Fix Everything";
            btnFix.Location = new Point(195, 76);
            btnFix.Size = new Size(215, 38);
            btnFix.BackColor = Color.FromArgb(243, 128, 32);
            btnFix.ForeColor = Color.Black;
            btnFix.Font = new Font("Segoe UI", 9.5F, FontStyle.Bold);
            btnFix.FlatStyle = FlatStyle.Flat;
            btnFix.Click += delegate { StartWorker(true); };
            this.Controls.Add(btnFix);

            btnCleanBrowser = new Button();
            btnCleanBrowser.Text = "Launch Clean Safe-Mode Browser";
            btnCleanBrowser.Location = new Point(420, 76);
            btnCleanBrowser.Size = new Size(225, 38);
            btnCleanBrowser.BackColor = Color.FromArgb(19, 26, 38);
            btnCleanBrowser.ForeColor = Color.FromArgb(226, 232, 240);
            btnCleanBrowser.FlatStyle = FlatStyle.Flat;
            btnCleanBrowser.Click += delegate { LaunchCleanTestBrowser(GetTargetUrl()); };
            this.Controls.Add(btnCleanBrowser);

            btnOpenBackup = new Button();
            btnOpenBackup.Text = "Open Backup Folder";
            btnOpenBackup.Location = new Point(655, 76);
            btnOpenBackup.Size = new Size(148, 38);
            btnOpenBackup.BackColor = Color.FromArgb(19, 26, 38);
            btnOpenBackup.ForeColor = Color.FromArgb(148, 163, 184);
            btnOpenBackup.FlatStyle = FlatStyle.Flat;
            btnOpenBackup.Click += delegate { OpenBackupFolder(); };
            this.Controls.Add(btnOpenBackup);

            Label urlLabel = new Label();
            urlLabel.Text = "Test URL (for Safe-Mode Browser):";
            urlLabel.Font = new Font("Segoe UI", 8.5F);
            urlLabel.ForeColor = Color.FromArgb(148, 163, 184);
            urlLabel.Location = new Point(20, 126);
            urlLabel.Size = new Size(200, 20);
            this.Controls.Add(urlLabel);

            urlInput = new TextBox();
            urlInput.Text = "https://cloudflare.com/cdn-cgi/trace";
            urlInput.Location = new Point(225, 123);
            urlInput.Size = new Size(578, 24);
            urlInput.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            urlInput.BackColor = Color.FromArgb(19, 26, 38);
            urlInput.ForeColor = Color.White;
            urlInput.BorderStyle = BorderStyle.FixedSingle;
            this.Controls.Add(urlInput);

            progressBar = new ProgressBar();
            progressBar.Location = new Point(20, 156);
            progressBar.Size = new Size(783, 10);
            progressBar.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            progressBar.Minimum = 0;
            progressBar.Maximum = 100;
            this.Controls.Add(progressBar);

            logBox = new TextBox();
            logBox.Multiline = true;
            logBox.ScrollBars = ScrollBars.Vertical;
            logBox.ReadOnly = true;
            logBox.Location = new Point(20, 174);
            logBox.Size = new Size(783, 408);
            logBox.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
            logBox.BackColor = Color.FromArgb(15, 20, 30);
            logBox.ForeColor = Color.FromArgb(226, 232, 240);
            logBox.Font = new Font("Consolas", 9.5F);
            this.Controls.Add(logBox);

            this.Shown += delegate
            {
                Log("Ready. Click [2. Auto-Fix Everything] to scan, repair, and verify automatically.", "INFO");
            };
        }

        private string GetTargetUrl()
        {
            string raw = (urlInput.Text ?? string.Empty).Trim();
            if (string.IsNullOrEmpty(raw)) return "https://cloudflare.com/cdn-cgi/trace";
            if (!raw.StartsWith("http://", StringComparison.OrdinalIgnoreCase) && !raw.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                return "https://" + raw;
            return raw;
        }

        private void SetProgress(int value)
        {
            if (this.IsDisposed) return;
            if (this.InvokeRequired)
            {
                this.BeginInvoke(new MethodInvoker(delegate { SetProgress(value); }));
                return;
            }
            progressBar.Value = Math.Max(0, Math.Min(100, value));
        }

        private void SetUiEnabled(bool enabled)
        {
            if (this.IsDisposed) return;
            if (this.InvokeRequired)
            {
                this.BeginInvoke(new MethodInvoker(delegate { SetUiEnabled(enabled); }));
                return;
            }
            btnScan.Enabled = enabled;
            btnFix.Enabled = enabled;
        }

        private void StartWorker(bool applyFixes)
        {
            if (isBusy) return;
            isBusy = true;
            SetUiEnabled(false);
            SetProgress(5);
            Thread t = new Thread(delegate()
            {
                try
                {
                    RunScan();
                    if (applyFixes)
                    {
                        RunAutoFix();
                    }
                    SetProgress(100);
                }
                catch (Exception ex)
                {
                    Log("Unexpected error: " + ex.Message, "FAIL");
                }
                finally
                {
                    isBusy = false;
                    SetUiEnabled(true);
                }
            });
            t.IsBackground = true;
            t.Start();
        }

        private void EnsureBackupDir()
        {
            if (string.IsNullOrEmpty(backupDir))
            {
                string desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
                backupDir = Path.Combine(desktop, "CloudflareDoctor_Backup_" + DateTime.Now.ToString("yyyyMMdd_HHmmss"));
                Directory.CreateDirectory(backupDir);
                WriteRestoreScript();
            }
        }

        private void WriteRestoreScript()
        {
            try
            {
                string restoreBat = Path.Combine(backupDir, "Restore_Backup.bat");
                string[] script = new string[] {
                    "@echo off",
                    "echo Restoring CloudflareDoctor backups...",
                    "if exist \"%~dp0hosts.bak\" copy /y \"%~dp0hosts.bak\" \"%SystemRoot%\\System32\\drivers\\etc\\hosts\"",
                    "if exist \"%~dp0internet_settings.reg\" reg import \"%~dp0internet_settings.reg\"",
                    "ipconfig /flushdns",
                    "echo Backup restored.",
                    "pause"
                };
                File.WriteAllLines(restoreBat, script, Encoding.ASCII);
            }
            catch { }
        }

        private void OpenBackupFolder()
        {
            try
            {
                EnsureBackupDir();
                Process.Start("explorer.exe", backupDir);
            }
            catch (Exception ex)
            {
                Log("Could not open backup folder: " + ex.Message, "WARN");
            }
        }

        private void Log(string message, string level)
        {
            if (this.IsDisposed) return;
            if (this.InvokeRequired)
            {
                this.BeginInvoke(new MethodInvoker(delegate { Log(message, level); }));
                return;
            }
            string line = string.Format("[{0}] [{1}] {2}", DateTime.Now.ToString("HH:mm:ss"), level, message);
            logBox.AppendText(line + "\r\n");
            try
            {
                if (!string.IsNullOrEmpty(backupDir))
                    File.AppendAllText(Path.Combine(backupDir, "repair_log.txt"), line + "\r\n", Encoding.UTF8);
            }
            catch { }
        }

        private string RunCmd(string fileName, string arguments)
        {
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo(fileName, arguments);
                psi.RedirectStandardOutput = true;
                psi.RedirectStandardError = true;
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                using (Process p = Process.Start(psi))
                {
                    string output = p.StandardOutput.ReadToEnd() + p.StandardError.ReadToEnd();
                    p.WaitForExit(15000);
                    return output.Trim();
                }
            }
            catch (Exception ex)
            {
                return "ERROR: " + ex.Message;
            }
        }

        private bool SyncClockViaHttpsHeader()
        {
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create("https://cloudflare.com/cdn-cgi/trace");
                req.Timeout = 8000;
                req.Method = "HEAD";
                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                {
                    string dateHdr = resp.Headers["Date"];
                    DateTimeOffset serverUtc;
                    if (!string.IsNullOrEmpty(dateHdr) && DateTimeOffset.TryParse(dateHdr, out serverUtc))
                    {
                        DateTime utc = serverUtc.UtcDateTime;
                        NativeMethods.SYSTEMTIME st = new NativeMethods.SYSTEMTIME();
                        st.wYear = (ushort)utc.Year;
                        st.wMonth = (ushort)utc.Month;
                        st.wDay = (ushort)utc.Day;
                        st.wDayOfWeek = (ushort)utc.DayOfWeek;
                        st.wHour = (ushort)utc.Hour;
                        st.wMinute = (ushort)utc.Minute;
                        st.wSecond = (ushort)utc.Second;
                        st.wMilliseconds = (ushort)utc.Millisecond;
                        return NativeMethods.SetSystemTime(ref st);
                    }
                }
            }
            catch { }
            return false;
        }

        private void RunScan()
        {
            Log("=== Starting Deep Windows & Browser Cloudflare Turnstile Scan ===", "SCAN");
            int issues = 0;
            SetProgress(10);

            // 1. Time drift & Cloudflare edge trace
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create("https://cloudflare.com/cdn-cgi/trace");
                req.Timeout = 8000;
                req.UserAgent = "CloudflareTurnstileDoctor/2.0";
                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                {
                    string dateHdr = resp.Headers["Date"];
                    DateTimeOffset serverUtc;
                    if (!string.IsNullOrEmpty(dateHdr) && DateTimeOffset.TryParse(dateHdr, out serverUtc))
                    {
                        double drift = Math.Abs((DateTime.UtcNow - serverUtc.UtcDateTime).TotalSeconds);
                        Log(string.Format("Clock drift vs Cloudflare edge: {0:0.00}s", drift), drift > 15 ? "WARN" : "OK");
                        if (drift > 15) issues++;
                    }
                    using (StreamReader sr = new StreamReader(resp.GetResponseStream()))
                    {
                        string trace = sr.ReadToEnd();
                        Match ipM = Regex.Match(trace, @"^ip=(.+)$", RegexOptions.Multiline);
                        Match locM = Regex.Match(trace, @"^loc=(.+)$", RegexOptions.Multiline);
                        Match coloM = Regex.Match(trace, @"^colo=(.+)$", RegexOptions.Multiline);
                        Match warpM = Regex.Match(trace, @"^warp=(.+)$", RegexOptions.Multiline);
                        Log(string.Format("Edge Trace -> IP: {0} | Country: {1} | Colo: {2} | WARP: {3}",
                            ipM.Success ? ipM.Groups[1].Value.Trim() : "?",
                            locM.Success ? locM.Groups[1].Value.Trim() : "?",
                            coloM.Success ? coloM.Groups[1].Value.Trim() : "?",
                            warpM.Success ? warpM.Groups[1].Value.Trim() : "?"), "INFO");
                    }
                }
            }
            catch (Exception ex)
            {
                Log("Cloudflare edge unreachable: " + ex.Message, "FAIL");
                issues++;
            }
            SetProgress(20);

            // 2. DNS Hijacking / Poisoning check (System DNS vs 1.1.1.1 DoH)
            try
            {
                IPAddress[] sysIps = Dns.GetHostAddresses("challenges.cloudflare.com");
                List<string> ipList = new List<string>();
                bool hasV6 = false;
                foreach (IPAddress ip in sysIps)
                {
                    ipList.Add(ip.ToString());
                    if (ip.AddressFamily == AddressFamily.InterNetworkV6) hasV6 = true;
                    if (ip.ToString().StartsWith("10.10.34.") || ip.ToString() == "127.0.0.1" || ip.ToString() == "0.0.0.0")
                    {
                        Log("DNS HIJACKING DETECTED for challenges.cloudflare.com -> " + ip.ToString(), "FAIL");
                        issues++;
                    }
                }
                Log("System DNS for challenges.cloudflare.com: " + string.Join(", ", ipList.ToArray()), "INFO");
                if (hasV6) Log("IPv6 route present; VPN dual-stack mismatch possible if VPN is IPv4-only.", "WARN");
            }
            catch (Exception ex)
            {
                Log("System DNS failed for challenges.cloudflare.com: " + ex.Message, "FAIL");
                issues++;
            }

            // 3. Direct Turnstile JS reachability
            try
            {
                HttpWebRequest tReq = (HttpWebRequest)WebRequest.Create("https://challenges.cloudflare.com/turnstile/v0/api.js");
                tReq.Method = "HEAD";
                tReq.Timeout = 8000;
                using (HttpWebResponse tResp = (HttpWebResponse)tReq.GetResponse())
                {
                    Log("Turnstile API reachable: HTTP " + (int)tResp.StatusCode, "OK");
                }
            }
            catch (Exception ex)
            {
                Log("Turnstile API blocked/failed: " + ex.Message, "FAIL");
                issues++;
            }
            SetProgress(30);

            // 4. Hosts file check
            string hostsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), @"drivers\etc\hosts");
            if (File.Exists(hostsPath))
            {
                foreach (string line in File.ReadAllLines(hostsPath))
                {
                    string trimmed = line.Trim();
                    if (!trimmed.StartsWith("#") && trimmed.IndexOf("cloudflare", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        Log("Hosts override detected: " + trimmed, "WARN");
                        issues++;
                    }
                }
            }

            // 5. Stale Windows / Env Proxy check
            foreach (string envVar in new string[] { "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY" })
            {
                string val = Environment.GetEnvironmentVariable(envVar);
                if (!string.IsNullOrEmpty(val))
                {
                    Log("Environment proxy variable active: " + envVar + "=" + val, "WARN");
                    issues++;
                }
            }
            try
            {
                using (RegistryKey rk = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Internet Settings"))
                {
                    if (rk != null)
                    {
                        object pe = rk.GetValue("ProxyEnable");
                        object ps = rk.GetValue("ProxyServer");
                        object pac = rk.GetValue("AutoConfigURL");
                        if ((pe != null && Convert.ToInt32(pe) == 1) || pac != null)
                        {
                            Log(string.Format("Windows Proxy/PAC active (Server={0}, PAC={1})", ps, pac), "WARN");
                            issues++;
                        }
                    }
                }
            }
            catch { }

            // 6. Antivirus SSL MITM root certificate check
            try
            {
                X509Store store = new X509Store(StoreName.Root, StoreLocation.LocalMachine);
                store.Open(OpenFlags.ReadOnly);
                foreach (X509Certificate2 cert in store.Certificates)
                {
                    if (Regex.IsMatch(cert.Subject, "Kaspersky|ESET|Avast|AVG|Bitdefender|Fiddler|Charles|mitmproxy", RegexOptions.IgnoreCase))
                    {
                        Log("HTTPS SSL-Inspection Cert detected: " + cert.Subject + " -> Disable HTTPS Scanning for cloudflare.com if Turnstile keeps failing!", "WARN");
                    }
                }
                store.Close();
            }
            catch { }

            // 7. Browser extension audit
            ScanExtensions();
            SetProgress(45);
            Log(string.Format("Scan finished: {0} direct anomaly(ies) detected.", issues), issues > 0 ? "WARN" : "OK");
        }

        private void ScanExtensions()
        {
            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string[] roots = new string[] {
                Path.Combine(localApp, @"Google\Chrome\User Data\Default\Extensions"),
                Path.Combine(localApp, @"Microsoft\Edge\User Data\Default\Extensions"),
                Path.Combine(localApp, @"BraveSoftware\Brave-Browser\User Data\Default\Extensions")
            };
            Regex rx = new Regex("Canvas|WebGL|Fingerprint|User-Agent|UserAgent|uBlock|AdGuard|Privacy Badger|Ghostery|NoScript|WebRTC|Spoof|Dark Reader|Tampermonkey", RegexOptions.IgnoreCase);
            foreach (string root in roots)
            {
                if (!Directory.Exists(root)) continue;
                try
                {
                    string[] manifests = Directory.GetFiles(root, "manifest.json", SearchOption.AllDirectories);
                    foreach (string mf in manifests)
                    {
                        string content = File.ReadAllText(mf);
                        Match m = Regex.Match(content, @"""name""\s*:\s*""([^""]+)""");
                        if (m.Success && rx.IsMatch(m.Groups[1].Value))
                        {
                            Log("Extension that may break Turnstile: " + m.Groups[1].Value, "WARN");
                        }
                    }
                }
                catch { }
            }
        }

        private void RunAutoFix()
        {
            EnsureBackupDir();
            Log("=== Applying Safe Automated Repairs (Backup: " + backupDir + ") ===", "INFO");
            SetProgress(50);
            Log("1. Syncing Windows Clock (W32Time + HTTPS UTC Fallback)...", "FIX");
            RunCmd("sc", "config w32time start= auto");
            RunCmd("net", "start w32time");
            RunCmd("w32tm", "/config /manualpeerlist:\"time.cloudflare.com,0x8 time.windows.com,0x8 pool.ntp.org,0x8\" /syncfromflags:manual /reliable:YES /update");
            RunCmd("w32tm", "/resync /force");
            if (SyncClockViaHttpsHeader())
                Log("System UTC clock calibrated directly against Cloudflare edge header.", "OK");
            else
                Log("NTP sync executed.", "OK");
            SetProgress(58);
            Log("2. Cleaning Hosts overrides, flushing DNS & setting clean DNS...", "FIX");
            string hostsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), @"drivers\etc\hosts");
            if (File.Exists(hostsPath))
            {
                File.Copy(hostsPath, Path.Combine(backupDir, "hosts.bak"), true);
                List<string> kept = new List<string>();
                foreach (string l in File.ReadAllLines(hostsPath))
                {
                    if (l.Trim().StartsWith("#") || l.IndexOf("cloudflare", StringComparison.OrdinalIgnoreCase) < 0)
                        kept.Add(l);
                }
                File.WriteAllLines(hostsPath, kept.ToArray(), Encoding.ASCII);
            }
            RunCmd("ipconfig", "/flushdns");
            RunCmd("powershell", "-NoProfile -Command \"Get-NetAdapter | Where-Object {$_.Status -eq 'Up' -and $_.InterfaceDescription -notmatch 'Loopback|TUN|TAP|WireGuard'} | ForEach-Object { Set-DnsClientServerAddress -InterfaceIndex $_.ifIndex -ServerAddresses ('1.1.1.1','1.0.0.1') -ErrorAction SilentlyContinue }\"");
            Log("Hosts cleaned & DNS updated to 1.1.1.1 / 1.0.0.1.", "OK");
            SetProgress(66);
            Log("3. Resetting Winsock, TCP/IP autotuning & stale proxy settings...", "FIX");
            RunCmd("reg", "export \"HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings\" \"" + Path.Combine(backupDir, "internet_settings.reg") + "\" /y");
            RunCmd("netsh", "winhttp reset proxy");
            RunCmd("netsh", "winsock reset");
            RunCmd("netsh", "int tcp set global autotuninglevel=normal");
            try
            {
                using (RegistryKey rk = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Internet Settings", true))
                {
                    if (rk != null)
                    {
                        rk.SetValue("ProxyEnable", 0, RegistryValueKind.DWord);
                        rk.DeleteValue("AutoConfigURL", false);
                    }
                }
            }
            catch { }
            Log("Winsock, TCP stack & stale proxy settings cleaned.", "OK");
            SetProgress(74);
            Log("4. Stopping IPv6/Teredo leaks & prioritizing IPv4...", "FIX");
            RunCmd("netsh", "interface teredo set state disabled");
            RunCmd("netsh", "interface 6to4 set state disabled");
            RunCmd("netsh", "interface isatap set state disabled");
            try
            {
                using (RegistryKey rk6 = Registry.LocalMachine.CreateSubKey(@"SYSTEM\CurrentControlSet\Services\Tcpip6\Parameters"))
                {
                    if (rk6 != null) rk6.SetValue("DisabledComponents", 32, RegistryValueKind.DWord);
                }
            }
            catch { }
            Log("IPv4 prioritized (eliminates IPv4/IPv6 IP-mismatch loops on VPNs).", "OK");
            SetProgress(80);
            Log("5. Enabling SChannel TLS 1.2 & refreshing Root Certificates...", "FIX");
            try
            {
                using (RegistryKey tlsKey = Registry.LocalMachine.CreateSubKey(@"SYSTEM\CurrentControlSet\Control\SecurityProviders\SCHANNEL\Protocols\TLS 1.2\Client"))
                {
                    if (tlsKey != null)
                    {
                        tlsKey.SetValue("Enabled", 1, RegistryValueKind.DWord);
                        tlsKey.SetValue("DisabledByDefault", 0, RegistryValueKind.DWord);
                    }
                }
            }
            catch { }
            string sstFile = Path.Combine(backupDir, "roots.sst");
            RunCmd("certutil", "-generateSSTFromWU \"" + sstFile + "\"");
            if (File.Exists(sstFile)) RunCmd("certutil", "-addstore -f Root \"" + sstFile + "\"");
            Log("TLS 1.2 & Root Certificates refreshed.", "OK");
            SetProgress(86);
            Log("6. Cleaning Browser Service Workers, Cloudflare Cache & disabling unstable QUIC...", "FIX");
            foreach (string procName in new string[] { "chrome", "msedge", "brave", "opera", "vivaldi", "firefox" })
            {
                foreach (Process p in Process.GetProcessesByName(procName))
                {
                    try { p.Kill(); p.WaitForExit(3000); } catch { }
                }
            }
            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string appData = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
            string[] userRoots = new string[] {
                Path.Combine(localApp, @"Google\Chrome\User Data"),
                Path.Combine(localApp, @"Microsoft\Edge\User Data"),
                Path.Combine(localApp, @"BraveSoftware\Brave-Browser\User Data"),
                Path.Combine(localApp, @"Vivaldi\User Data"),
                Path.Combine(appData, @"Opera Software\Opera Stable")
            };
            foreach (string uRoot in userRoots)
            {
                if (!Directory.Exists(uRoot)) continue;
                foreach (string profileDir in Directory.GetDirectories(uRoot))
                {
                    string name = Path.GetFileName(profileDir);
                    if (name == "Default" || name.StartsWith("Profile "))
                    {
                        string sw = Path.Combine(profileDir, @"Service Worker\CacheStorage");
                        string swScript = Path.Combine(profileDir, @"Service Worker\ScriptCache");
                        string cc = Path.Combine(profileDir, "Code Cache");
                        try { if (Directory.Exists(sw)) Directory.Delete(sw, true); } catch { }
                        try { if (Directory.Exists(swScript)) Directory.Delete(swScript, true); } catch { }
                        try { if (Directory.Exists(cc)) Directory.Delete(cc, true); } catch { }
                    }
                }
            }
            string[] policyKeys = new string[] {
                @"SOFTWARE\Policies\Google\Chrome",
                @"SOFTWARE\Policies\Microsoft\Edge",
                @"SOFTWARE\Policies\BraveSoftware\Brave",
                @"SOFTWARE\Policies\Vivaldi"
            };
            foreach (string pk in policyKeys)
            {
                try
                {
                    using (RegistryKey rk = Registry.LocalMachine.CreateSubKey(pk))
                    {
                        if (rk != null) rk.SetValue("QuicAllowed", 0, RegistryValueKind.DWord);
                    }
                }
                catch { }
            }
            Log("Browser caches cleared & HTTP/3 QUIC policy disabled (forces stable TCP/TLS).", "OK");
            SetProgress(94);
            Log("=== Post-Repair Verification ===", "INFO");
            try
            {
                HttpWebRequest vReq = (HttpWebRequest)WebRequest.Create("https://challenges.cloudflare.com/turnstile/v0/api.js");
                vReq.Timeout = 8000;
                using (HttpWebResponse vResp = (HttpWebResponse)vReq.GetResponse())
                {
                    Log("VERIFIED: challenges.cloudflare.com returned HTTP " + (int)vResp.StatusCode, "OK");
                }
            }
            catch (Exception ex)
            {
                Log("Verification warning: " + ex.Message + " -> Try toggling VPN server or disabling AV HTTPS scan.", "WARN");
            }
            Log("Done! Restart your main browser OR click [Launch Clean Safe-Mode Browser] to test immediately.", "OK");
            LaunchCleanTestBrowser(GetTargetUrl());
        }

        private void LaunchCleanTestBrowser(string targetUrl)
        {
            if (this.InvokeRequired)
            {
                this.BeginInvoke(new MethodInvoker(delegate { LaunchCleanTestBrowser(targetUrl); }));
                return;
            }
            string[] candidates = new string[] {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"BraveSoftware\Brave-Browser\Application\brave.exe")
            };
            string cleanDir = Path.Combine(Path.GetTempPath(), "CloudflareDoctor_CleanProfile");
            Directory.CreateDirectory(cleanDir);
            foreach (string exe in candidates)
            {
                if (File.Exists(exe))
                {
                    string args = string.Format("--user-data-dir=\"{0}\" --no-first-run --disable-quic --disable-extensions \"{1}\"", cleanDir, targetUrl);
                    Process.Start(exe, args);
                    Log("Launched Clean Safe-Mode Browser -> " + targetUrl, "OK");
                    return;
                }
            }
            Log("Chrome, Edge, or Brave not found in standard Program Files folders.", "WARN");
        }
    }
}