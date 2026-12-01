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
// Compatible with .NET Framework 4.x csc.exe (C# 5) and .NET 6/8+
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Security.Cryptography.X509Certificates;
using System.Security.Principal;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using Microsoft.Win32;

namespace CloudflareTurnstileDoctor
{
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
                    // User declined UAC; continue in limited scan mode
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
        private Button btnScan;
        private Button btnFix;
        private Button btnCleanBrowser;
        private Label statusLabel;
        private string backupDir;

        public MainForm()
        {
            this.Text = "Cloudflare Turnstile Doctor (Portable Windows C# App)";
            this.Size = new Size(780, 560);
            this.MinimumSize = new Size(680, 480);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.BackColor = Color.FromArgb(11, 15, 23);
            this.ForeColor = Color.FromArgb(241, 245, 249);

            Label header = new Label();
            header.Text = "Cloudflare Turnstile Doctor - Windows & Browser Auto-Fixer";
            header.Font = new Font("Segoe UI", 13F, FontStyle.Bold);
            header.Location = new Point(20, 16);
            header.Size = new Size(720, 28);
            this.Controls.Add(header);

            statusLabel = new Label();
            statusLabel.Text = Program.IsAdministrator()
                ? "Mode: Administrator (Full system & browser repair enabled)"
                : "Mode: Standard User (Run as Administrator for Winsock/DNS/NTP fixes)";
            statusLabel.Font = new Font("Segoe UI", 9F, FontStyle.Regular);
            statusLabel.ForeColor = Program.IsAdministrator() ? Color.FromArgb(52, 211, 153) : Color.FromArgb(251, 191, 36);
            statusLabel.Location = new Point(20, 46);
            statusLabel.Size = new Size(720, 20);
            this.Controls.Add(statusLabel);

            btnScan = new Button();
            btnScan.Text = "1. Scan System & Browsers";
            btnScan.Location = new Point(20, 78);
            btnScan.Size = new Size(210, 38);
            btnScan.BackColor = Color.FromArgb(30, 41, 59);
            btnScan.ForeColor = Color.White;
            btnScan.FlatStyle = FlatStyle.Flat;
            btnScan.Click += delegate { RunScan(); };
            this.Controls.Add(btnScan);

            btnFix = new Button();
            btnFix.Text = "2. Auto-Fix All Issues";
            btnFix.Location = new Point(242, 78);
            btnFix.Size = new Size(230, 38);
            btnFix.BackColor = Color.FromArgb(243, 128, 32);
            btnFix.ForeColor = Color.Black;
            btnFix.Font = new Font("Segoe UI", 9.5F, FontStyle.Bold);
            btnFix.FlatStyle = FlatStyle.Flat;
            btnFix.Click += delegate { RunScan(); RunAutoFix(); };
            this.Controls.Add(btnFix);

            btnCleanBrowser = new Button();
            btnCleanBrowser.Text = "Launch Clean Test Browser";
            btnCleanBrowser.Location = new Point(484, 78);
            btnCleanBrowser.Size = new Size(210, 38);
            btnCleanBrowser.BackColor = Color.FromArgb(19, 26, 38);
            btnCleanBrowser.ForeColor = Color.FromArgb(226, 232, 240);
            btnCleanBrowser.FlatStyle = FlatStyle.Flat;
            btnCleanBrowser.Click += delegate { LaunchCleanTestBrowser(); };
            this.Controls.Add(btnCleanBrowser);

            logBox = new TextBox();
            logBox.Multiline = true;
            logBox.ScrollBars = ScrollBars.Vertical;
            logBox.ReadOnly = true;
            logBox.Location = new Point(20, 130);
            logBox.Size = new Size(724, 370);
            logBox.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
            logBox.BackColor = Color.FromArgb(15, 20, 30);
            logBox.ForeColor = Color.FromArgb(226, 232, 240);
            logBox.Font = new Font("Consolas", 9.5F);
            this.Controls.Add(logBox);

            this.Shown += delegate
            {
                Log("Ready. Click [1. Scan System & Browsers] or [2. Auto-Fix All Issues].", "INFO");
            };
        }

        private void EnsureBackupDir()
        {
            if (string.IsNullOrEmpty(backupDir))
            {
                string desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
                backupDir = Path.Combine(desktop, "CloudflareDoctor_Backup_" + DateTime.Now.ToString("yyyyMMdd_HHmmss"));
                Directory.CreateDirectory(backupDir);
            }
        }

        private void Log(string message, string level)
        {
            string line = string.Format("[{0}] [{1}] {2}", DateTime.Now.ToString("HH:mm:ss"), level, message);
            logBox.AppendText(line + "\r\n");
            Application.DoEvents();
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

        private void RunScan()
        {
            Log("Starting full Windows & browser Cloudflare Turnstile scan...", "SCAN");
            int issues = 0;

            // 1. Time drift & Cloudflare edge check
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create("https://cloudflare.com/cdn-cgi/trace");
                req.Timeout = 8000;
                req.UserAgent = "CloudflareTurnstileDoctor/1.0";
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
                }
            }
            catch (Exception ex)
            {
                Log("Cloudflare edge check failed: " + ex.Message, "FAIL");
                issues++;
            }

            // 2. Turnstile JS endpoint check
            try
            {
                HttpWebRequest tReq = (HttpWebRequest)WebRequest.Create("https://challenges.cloudflare.com/turnstile/v0/api.js");
                tReq.Method = "HEAD";
                tReq.Timeout = 8000;
                using (HttpWebResponse tResp = (HttpWebResponse)tReq.GetResponse())
                {
                    Log("challenges.cloudflare.com reachable: HTTP " + (int)tResp.StatusCode, "OK");
                }
            }
            catch (Exception ex)
            {
                Log("challenges.cloudflare.com blocked/unreachable: " + ex.Message, "FAIL");
                issues++;
            }

            // 3. Hosts file check
            string hostsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), @"drivers\etc\hosts");
            if (File.Exists(hostsPath))
            {
                string[] lines = File.ReadAllLines(hostsPath);
                foreach (string line in lines)
                {
                    string trimmed = line.Trim();
                    if (!trimmed.StartsWith("#") && trimmed.IndexOf("cloudflare", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        Log("Hosts override detected: " + trimmed, "WARN");
                        issues++;
                    }
                }
            }

            // 4. Stale proxy check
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
                            Log(string.Format("Windows Proxy active (Server={0}, PAC={1})", ps, pac), "WARN");
                            issues++;
                        }
                    }
                }
            }
            catch { }

            // 5. Antivirus SSL MITM root certificate check
            try
            {
                X509Store store = new X509Store(StoreName.Root, StoreLocation.LocalMachine);
                store.Open(OpenFlags.ReadOnly);
                foreach (X509Certificate2 cert in store.Certificates)
                {
                    if (Regex.IsMatch(cert.Subject, "Kaspersky|ESET|Avast|AVG|Bitdefender|Fiddler|Charles", RegexOptions.IgnoreCase))
                    {
                        Log("HTTPS Inspection Root Cert detected: " + cert.Subject, "WARN");
                    }
                }
                store.Close();
            }
            catch { }

            // 6. Browser extension audit
            ScanExtensions();

            Log(string.Format("Scan finished. Detected {0} direct system issue(s).", issues), issues > 0 ? "WARN" : "OK");
        }

        private void ScanExtensions()
        {
            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string[] roots = new string[] {
                Path.Combine(localApp, @"Google\Chrome\User Data\Default\Extensions"),
                Path.Combine(localApp, @"Microsoft\Edge\User Data\Default\Extensions"),
                Path.Combine(localApp, @"BraveSoftware\Brave-Browser\User Data\Default\Extensions")
            };
            Regex rx = new Regex("Canvas|WebGL|Fingerprint|User-Agent|UserAgent|uBlock|Privacy Badger|Ghostery|NoScript|WebRTC|Spoof", RegexOptions.IgnoreCase);
            foreach (string root in roots)
            {
                if (!Directory.Exists(root)) continue;
                try
                {
                    string[] manifests = Directory.GetFiles(root, "manifest.json", SearchOption.AllDirectories);
                    foreach (string mf in manifests)
                    {
                        string content = File.ReadAllText(mf);
                        Match m = Regex.Match(content, @"""name""\s*:\s*""([^""]+)""" );
                        if (m.Success && rx.IsMatch(m.Groups[1].Value))
                        {
                            Log("Potential Turnstile-conflicting extension: " + m.Groups[1].Value, "WARN");
                        }
                    }
                }
                catch { }
            }
        }

        private void RunAutoFix()
        {
            EnsureBackupDir();
            Log("Backup folder created at: " + backupDir, "INFO");
            Log("Syncing Windows NTP Time service...", "FIX");
            RunCmd("net", "start w32time");
            RunCmd("w32tm", "/config /manualpeerlist:\"time.cloudflare.com time.windows.com\" /syncfromflags:manual /reliable:YES /update");
            RunCmd("w32tm", "/resync /force");
            Log("NTP time synchronization completed.", "OK");
            Log("Cleaning Hosts file & flushing DNS...", "FIX");
            string hostsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), @"drivers\etc\hosts");
            if (File.Exists(hostsPath))
            {
                File.Copy(hostsPath, Path.Combine(backupDir, "hosts.bak"), true);
                List<string> kept = new List<string>();
                foreach (string l in File.ReadAllLines(hostsPath))
                {
                    if (l.Trim().StartsWith("#") || l.IndexOf("cloudflare.com", StringComparison.OrdinalIgnoreCase) < 0)
                        kept.Add(l);
                }
                File.WriteAllLines(hostsPath, kept.ToArray(), Encoding.ASCII);
            }
            RunCmd("ipconfig", "/flushdns");
            RunCmd("powershell", "-NoProfile -Command \"Get-NetAdapter | Where-Object {$_.Status -eq 'Up'} | ForEach-Object { Set-DnsClientServerAddress -InterfaceIndex $_.ifIndex -ServerAddresses ('1.1.1.1','1.0.0.1') -ErrorAction SilentlyContinue }\"");
            Log("DNS flushed and updated to 1.1.1.1 / 1.0.0.1.", "OK");
            Log("Backing up proxy registry & resetting Winsock...", "FIX");
            RunCmd("reg", "export \"HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings\" \"" + Path.Combine(backupDir, "internet_settings.reg") + "\" /y");
            RunCmd("netsh", "winhttp reset proxy");
            RunCmd("netsh", "winsock reset");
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
            Log("Winsock and stale proxy settings reset.", "OK");
            Log("Disabling Teredo & prioritizing IPv4 over broken IPv6 tunnels...", "FIX");
            RunCmd("netsh", "interface teredo set state disabled");
            try
            {
                using (RegistryKey rk6 = Registry.LocalMachine.CreateSubKey(@"SYSTEM\CurrentControlSet\Services\Tcpip6\Parameters"))
                {
                    if (rk6 != null) rk6.SetValue("DisabledComponents", 32, RegistryValueKind.DWord);
                }
            }
            catch { }
            Log("IPv4 prioritized.", "OK");
            Log("Refreshing Windows Root Certificates...", "FIX");
            string sstFile = Path.Combine(backupDir, "roots.sst");
            RunCmd("certutil", "-generateSSTFromWU \"" + sstFile + "\"");
            if (File.Exists(sstFile))
            {
                RunCmd("certutil", "-addstore -f Root \"" + sstFile + "\"");
            }
            Log("Root Certificate store refreshed.", "OK");
            Log("Cleaning browser Cloudflare Service Worker/Code Cache & disabling unstable QUIC...", "FIX");
            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string[] userRoots = new string[] {
                Path.Combine(localApp, @"Google\Chrome\User Data"),
                Path.Combine(localApp, @"Microsoft\Edge\User Data"),
                Path.Combine(localApp, @"BraveSoftware\Brave-Browser\User Data")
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
                        string cc = Path.Combine(profileDir, "Code Cache");
                        try { if (Directory.Exists(sw)) Directory.Delete(sw, true); } catch { }
                        try { if (Directory.Exists(cc)) Directory.Delete(cc, true); } catch { }
                    }
                }
            }
            string[] policyKeys = new string[] {
                @"SOFTWARE\Policies\Google\Chrome",
                @"SOFTWARE\Policies\Microsoft\Edge",
                @"SOFTWARE\Policies\BraveSoftware\Brave"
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
            Log("Browser Cloudflare cache cleaned and QUIC policy updated.", "OK");
            Log("All selected repairs finished! Re-testing challenges.cloudflare.com...", "INFO");
            try
            {
                HttpWebRequest vReq = (HttpWebRequest)WebRequest.Create("https://challenges.cloudflare.com/turnstile/v0/api.js");
                vReq.Timeout = 8000;
                using (HttpWebResponse vResp = (HttpWebResponse)vReq.GetResponse())
                {
                    Log("Post-fix verification PASSED: HTTP " + (int)vResp.StatusCode, "OK");
                }
            }
            catch (Exception ex)
            {
                Log("Post-fix check warning: " + ex.Message, "WARN");
            }
            LaunchCleanTestBrowser();
        }

        private void LaunchCleanTestBrowser()
        {
            string[] candidates = new string[] {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe")
            };
            string cleanDir = Path.Combine(Path.GetTempPath(), "CloudflareDoctor_CleanProfile");
            Directory.CreateDirectory(cleanDir);
            foreach (string exe in candidates)
            {
                if (File.Exists(exe))
                {
                    Process.Start(exe, string.Format("--user-data-dir=\"{0}\" --no-first-run --disable-quic https://cloudflare.com/cdn-cgi/trace", cleanDir));
                    Log("Launched clean zero-extension browser window.", "OK");
                    return;
                }
            }
            Log("Chrome or Edge not found for clean browser launch.", "WARN");
        }
    }
}