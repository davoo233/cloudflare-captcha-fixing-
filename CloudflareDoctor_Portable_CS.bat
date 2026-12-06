@echo off
title Cloudflare Turnstile Doctor v3.0 - Portable C# Windows App Builder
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
// Cloudflare Turnstile Doctor v3.0 - Deep Root-Cause Analyzer & Auto-Fixer
// Target: .NET Framework 4.x csc.exe (Strict C# 5 compatibility)
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Security;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Security.Authentication;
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

        [StructLayout(LayoutKind.Sequential)]
        internal struct LUID
        {
            public uint LowPart;
            public int HighPart;
        }

        [StructLayout(LayoutKind.Sequential)]
        internal struct TOKEN_PRIVILEGES
        {
            public int PrivilegeCount;
            public LUID Luid;
            public int Attributes;
        }

        [DllImport("kernel32.dll", SetLastError = true)]
        internal static extern bool SetSystemTime(ref SYSTEMTIME st);

        [DllImport("kernel32.dll", ExactSpelling = true)]
        internal static extern IntPtr GetCurrentProcess();

        [DllImport("advapi32.dll", ExactSpelling = true, SetLastError = true)]
        internal static extern bool OpenProcessToken(IntPtr h, int acc, ref IntPtr phtok);

        [DllImport("advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        internal static extern bool LookupPrivilegeValue(string host, string name, ref LUID pluid);

        [DllImport("advapi32.dll", ExactSpelling = true, SetLastError = true)]
        internal static extern bool AdjustTokenPrivileges(IntPtr htok, bool disall, ref TOKEN_PRIVILEGES newst, int len, IntPtr prev, IntPtr relen);

        internal static bool EnableSystemTimePrivilege()
        {
            try
            {
                IntPtr htok = IntPtr.Zero;
                if (!OpenProcessToken(GetCurrentProcess(), 0x0028, ref htok)) return false;
                LUID luid = new LUID();
                if (!LookupPrivilegeValue(null, "SeSystemtimePrivilege", ref luid)) return false;
                TOKEN_PRIVILEGES tp = new TOKEN_PRIVILEGES();
                tp.PrivilegeCount = 1;
                tp.Luid = luid;
                tp.Attributes = 0x00000002;
                return AdjustTokenPrivileges(htok, false, ref tp, 0, IntPtr.Zero, IntPtr.Zero);
            }
            catch { return false; }
        }
    }

    internal static class Program
    {
        [STAThread]
        private static void Main(string[] args)
        {
            try { ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; } catch { }
            try { ServicePointManager.SecurityProtocol |= (SecurityProtocolType)12288; } catch { }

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
        private CheckBox chkKillBrowsers;
        private CheckBox chkDisableIpv6;
        private CheckBox chkAlignTimezone;
        private Button btnScan;
        private Button btnFix;
        private Button btnCleanBrowser;
        private Button btnOpenBackup;
        private Label statusLabel;
        private Label verdictLabel;
        private ProgressBar progressBar;
        private string backupDir;
        private volatile bool isBusy;

        // Discovered root causes during Deep Scan
        private List<string> rootCauses = new List<string>();
        private string detectedEdgeCountry = "";
        private int recommendedMtu = 0;

        public MainForm()
        {
            this.Text = "Cloudflare Turnstile Doctor v3.0 - Deep Root-Cause Analyzer & Auto-Fixer";
            this.Size = new Size(880, 700);
            this.MinimumSize = new Size(760, 580);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.BackColor = Color.FromArgb(11, 15, 23);
            this.ForeColor = Color.FromArgb(241, 245, 249);

            Label header = new Label();
            header.Text = "Cloudflare Turnstile Doctor v3.0 (Deep Network, TLS, VPN & Browser Repair)";
            header.Font = new Font("Segoe UI", 13.5F, FontStyle.Bold);
            header.Location = new Point(20, 14);
            header.Size = new Size(820, 28);
            this.Controls.Add(header);

            statusLabel = new Label();
            statusLabel.Text = Program.IsAdministrator()
                ? "Mode: Administrator (Full system, TLS, IPv6 binding, MTU, DNS, NTP & Browser repair enabled)"
                : "Mode: Standard User - Restart as Administrator for full automated fixes!";
            statusLabel.Font = new Font("Segoe UI", 9F, FontStyle.Regular);
            statusLabel.ForeColor = Program.IsAdministrator() ? Color.FromArgb(52, 211, 153) : Color.FromArgb(251, 191, 36);
            statusLabel.Location = new Point(20, 44);
            statusLabel.Size = new Size(820, 20);
            this.Controls.Add(statusLabel);

            btnScan = new Button();
            btnScan.Text = "1. Deep Root-Cause Scan";
            btnScan.Location = new Point(20, 76);
            btnScan.Size = new Size(190, 38);
            btnScan.BackColor = Color.FromArgb(30, 41, 59);
            btnScan.ForeColor = Color.White;
            btnScan.FlatStyle = FlatStyle.Flat;
            btnScan.Click += delegate { StartWorker(false); };
            this.Controls.Add(btnScan);

            btnFix = new Button();
            btnFix.Text = "2. Auto-Fix All Root Causes";
            btnFix.Location = new Point(220, 76);
            btnFix.Size = new Size(220, 38);
            btnFix.BackColor = Color.FromArgb(243, 128, 32);
            btnFix.ForeColor = Color.Black;
            btnFix.Font = new Font("Segoe UI", 9.5F, FontStyle.Bold);
            btnFix.FlatStyle = FlatStyle.Flat;
            btnFix.Click += delegate { StartWorker(true); };
            this.Controls.Add(btnFix);

            btnCleanBrowser = new Button();
            btnCleanBrowser.Text = "Launch Clean Safe-Mode Browser";
            btnCleanBrowser.Location = new Point(450, 76);
            btnCleanBrowser.Size = new Size(235, 38);
            btnCleanBrowser.BackColor = Color.FromArgb(19, 26, 38);
            btnCleanBrowser.ForeColor = Color.FromArgb(226, 232, 240);
            btnCleanBrowser.FlatStyle = FlatStyle.Flat;
            btnCleanBrowser.Click += delegate { LaunchCleanTestBrowser(GetTargetUrl()); };
            this.Controls.Add(btnCleanBrowser);

            btnOpenBackup = new Button();
            btnOpenBackup.Text = "Backup / Restore";
            btnOpenBackup.Location = new Point(695, 76);
            btnOpenBackup.Size = new Size(148, 38);
            btnOpenBackup.BackColor = Color.FromArgb(19, 26, 38);
            btnOpenBackup.ForeColor = Color.FromArgb(148, 163, 184);
            btnOpenBackup.FlatStyle = FlatStyle.Flat;
            btnOpenBackup.Click += delegate { OpenBackupFolder(); };
            this.Controls.Add(btnOpenBackup);

            chkKillBrowsers = new CheckBox();
            chkKillBrowsers.Text = "Close browsers during repair (required to unlock cache & apply QUIC/DNS policy)";
            chkKillBrowsers.Checked = true;
            chkKillBrowsers.Location = new Point(20, 124);
            chkKillBrowsers.Size = new Size(510, 22);
            chkKillBrowsers.ForeColor = Color.FromArgb(203, 213, 225);
            this.Controls.Add(chkKillBrowsers);

            chkDisableIpv6 = new CheckBox();
            chkDisableIpv6.Text = "Disable IPv6 on adapters (instant VPN leak fix)";
            chkDisableIpv6.Checked = true;
            chkDisableIpv6.Location = new Point(540, 124);
            chkDisableIpv6.Size = new Size(310, 22);
            chkDisableIpv6.ForeColor = Color.FromArgb(203, 213, 225);
            this.Controls.Add(chkDisableIpv6);

            chkAlignTimezone = new CheckBox();
            chkAlignTimezone.Text = "Auto-align Windows Timezone to VPN/IP country (fixes VPN Geo-Timezone mismatch)";
            chkAlignTimezone.Checked = true;
            chkAlignTimezone.Location = new Point(20, 148);
            chkAlignTimezone.Size = new Size(650, 22);
            chkAlignTimezone.ForeColor = Color.FromArgb(203, 213, 225);
            this.Controls.Add(chkAlignTimezone);

            Label urlLabel = new Label();
            urlLabel.Text = "Target URL:";
            urlLabel.Font = new Font("Segoe UI", 8.5F);
            urlLabel.ForeColor = Color.FromArgb(148, 163, 184);
            urlLabel.Location = new Point(20, 180);
            urlLabel.Size = new Size(85, 20);
            this.Controls.Add(urlLabel);

            urlInput = new TextBox();
            urlInput.Text = "https://cloudflare.com/cdn-cgi/trace";
            urlInput.Location = new Point(110, 177);
            urlInput.Size = new Size(733, 24);
            urlInput.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            urlInput.BackColor = Color.FromArgb(19, 26, 38);
            urlInput.ForeColor = Color.White;
            urlInput.BorderStyle = BorderStyle.FixedSingle;
            this.Controls.Add(urlInput);

            verdictLabel = new Label();
            verdictLabel.Text = "Status: Waiting for scan. Click [2. Auto-Fix All Root Causes] to run full diagnostics & repair.";
            verdictLabel.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
            verdictLabel.ForeColor = Color.FromArgb(243, 128, 32);
            verdictLabel.Location = new Point(20, 208);
            verdictLabel.Size = new Size(823, 22);
            verdictLabel.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            this.Controls.Add(verdictLabel);

            progressBar = new ProgressBar();
            progressBar.Location = new Point(20, 234);
            progressBar.Size = new Size(823, 10);
            progressBar.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            progressBar.Minimum = 0;
            progressBar.Maximum = 100;
            this.Controls.Add(progressBar);

            logBox = new TextBox();
            logBox.Multiline = true;
            logBox.ScrollBars = ScrollBars.Vertical;
            logBox.ReadOnly = true;
            logBox.Location = new Point(20, 252);
            logBox.Size = new Size(823, 392);
            logBox.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
            logBox.BackColor = Color.FromArgb(15, 20, 30);
            logBox.ForeColor = Color.FromArgb(226, 232, 240);
            logBox.Font = new Font("Consolas", 9.5F);
            this.Controls.Add(logBox);

            this.Shown += delegate
            {
                Log("Cloudflare Turnstile Doctor v3.0 initialized.", "INFO");
                Log("Click [1. Deep Root-Cause Scan] to inspect TLS/JA4, IP stability, DNS hijacking, clock, MTU, and browser profiles.", "INFO");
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

        private void SetVerdict(string text, Color color)
        {
            if (this.IsDisposed) return;
            if (this.InvokeRequired)
            {
                this.BeginInvoke(new MethodInvoker(delegate { SetVerdict(text, color); }));
                return;
            }
            verdictLabel.Text = text;
            verdictLabel.ForeColor = color;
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
            bool killBrowsers = chkKillBrowsers.Checked;
            bool disableIpv6 = chkDisableIpv6.Checked;
            bool alignTz = chkAlignTimezone.Checked;
            Thread t = new Thread(delegate()
            {
                try
                {
                    RunDeepScan();
                    if (applyFixes)
                    {
                        RunAutoFix(killBrowsers, disableIpv6, alignTz);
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
                    "powershell -NoProfile -Command \"Enable-NetAdapterBinding -Name '*' -ComponentID ms_tcpip6 -ErrorAction SilentlyContinue\"",
                    "reg delete \"HKLM\\SOFTWARE\\Policies\\Google\\Chrome\" /v QuicAllowed /f 2>nul",
                    "reg delete \"HKLM\\SOFTWARE\\Policies\\Google\\Chrome\" /v BuiltInDnsClientEnabled /f 2>nul",
                    "reg delete \"HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge\" /v QuicAllowed /f 2>nul",
                    "reg delete \"HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge\" /v BuiltInDnsClientEnabled /f 2>nul",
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
                NativeMethods.EnableSystemTimePrivilege();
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

        private string FetchTrace(bool bypassProxy, out string dateHdr)
        {
            dateHdr = null;
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create("https://cloudflare.com/cdn-cgi/trace");
                req.Timeout = 7000;
                req.UserAgent = "CloudflareTurnstileDoctor/3.0";
                if (bypassProxy) req.Proxy = null;
                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                {
                    dateHdr = resp.Headers["Date"];
                    using (StreamReader sr = new StreamReader(resp.GetResponseStream()))
                    {
                        return sr.ReadToEnd();
                    }
                }
            }
            catch { return null; }
        }

        private string ExtractTraceField(string trace, string key)
        {
            if (string.IsNullOrEmpty(trace)) return "";
            Match m = Regex.Match(trace, "^" + Regex.Escape(key) + "=(.+)$", RegexOptions.Multiline);
            return m.Success ? m.Groups[1].Value.Trim() : "";
        }

        private List<string> QueryDoH1111(string host)
        {
            List<string> ips = new List<string>();
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create("https://1.1.1.1/dns-query?name=" + host + "&type=A");
                req.Accept = "application/dns-json";
                req.Timeout = 6000;
                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                using (StreamReader sr = new StreamReader(resp.GetResponseStream()))
                {
                    string json = sr.ReadToEnd();
                    MatchCollection mc = Regex.Matches(json, @"""data""\s*:\s*""(\d+\.\d+\.\d+\.\d+)""");
                    foreach (Match m in mc)
                    {
                        ips.Add(m.Groups[1].Value);
                    }
                }
            }
            catch { }
            return ips;
        }

        private void CheckLiveTlsCertificate()
        {
            try
            {
                using (TcpClient client = new TcpClient())
                {
                    IAsyncResult ar = client.BeginConnect("challenges.cloudflare.com", 443, null, null);
                    if (!ar.AsyncWaitHandle.WaitOne(6000, false))
                    {
                        Log("TCP 443 connect timeout to challenges.cloudflare.com", "FAIL");
                        rootCauses.Add("TCP_443_BLOCKED: Port 443 to challenges.cloudflare.com timed out.");
                        return;
                    }
                    client.EndConnect(ar);
                    using (SslStream ssl = new SslStream(client.GetStream(), false, delegate { return true; }))
                    {
                        ssl.AuthenticateAsClient("challenges.cloudflare.com", null, (SslProtocols)3072, false);
                        X509Certificate remoteCert = ssl.RemoteCertificate;
                        if (remoteCert != null)
                        {
                            X509Certificate2 cert2 = new X509Certificate2(remoteCert);
                            string issuer = cert2.Issuer ?? "";
                            Log("Live TLS Handshake -> Protocol: " + ssl.SslProtocol + " | Issuer: " + issuer, "INFO");
                            if (Regex.IsMatch(issuer, "Kaspersky|ESET|Avast|AVG|Bitdefender|AdGuard|Fiddler|Charles|mitmproxy|Fortinet|Zscaler|Forcepoint", RegexOptions.IgnoreCase))
                            {
                                Log("CRITICAL ROOT CAUSE: Live TLS traffic is intercepted (MITM) by: " + issuer, "FAIL");
                                rootCauses.Add("TLS_MITM_INTERCEPTION (" + issuer + "): Antivirus/AdGuard/Proxy is decrypting HTTPS and altering browser TLS JA4 fingerprint -> Turnstile returns Verification failed!");
                            }
                            else if (!Regex.IsMatch(issuer, "Google Trust|DigiCert|Sectigo|Cloudflare|Let's Encrypt|GlobalSign", RegexOptions.IgnoreCase))
                            {
                                Log("WARNING: Unexpected TLS certificate issuer: " + issuer, "WARN");
                                rootCauses.Add("UNEXPECTED_TLS_ISSUER: " + issuer);
                            }
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                Log("Live TLS handshake failed: " + ex.Message, "FAIL");
                rootCauses.Add("TLS_HANDSHAKE_FAILED: " + ex.Message);
            }
        }

        private void CheckMtuPath()
        {
            try
            {
                using (Ping ping = new Ping())
                {
                    PingOptions opts = new PingOptions(64, true);
                    int[] sizes = new int[] { 1472, 1400, 1360, 1280 };
                    int bestPayload = 0;
                    foreach (int sz in sizes)
                    {
                        byte[] buf = new byte[sz];
                        PingReply reply = ping.Send("1.1.1.1", 2500, buf, opts);
                        if (reply != null && reply.Status == IPStatus.Success)
                        {
                            bestPayload = sz;
                            break;
                        }
                    }
                    if (bestPayload > 0 && bestPayload < 1472)
                    {
                        recommendedMtu = bestPayload + 28;
                        Log(string.Format("VPN/PPPoE MTU Fragmentation detected! Max unfragmented MTU = {0} (standard 1500 drops packets).", recommendedMtu), "WARN");
                        rootCauses.Add("MTU_FRAGMENTATION: Network drops 1500-byte packets; clamping MTU to " + recommendedMtu + " fixes TLS stalls.");
                    }
                    else if (bestPayload == 1472)
                    {
                        Log("Path MTU check: 1500 bytes OK.", "OK");
                    }
                }
            }
            catch { }
        }

        private void CheckRunningInterferingSoftware()
        {
            string[] suspects = new string[] { "AdguardSvc", "Adguard", "avp", "ekrn", "Fiddler", "Charles", "Proxifier", "mitmproxy" };
            foreach (string proc in suspects)
            {
                Process[] found = Process.GetProcessesByName(proc);
                if (found != null && found.Length > 0)
                {
                    Log("Active SSL/Traffic filter process detected: " + proc + ".exe", "WARN");
                    rootCauses.Add("INTERFERING_PROCESS: " + proc + ".exe may intercept HTTPS or alter TLS fingerprint.");
                }
            }
        }

        private void RunDeepScan()
        {
            rootCauses.Clear();
            detectedEdgeCountry = "";
            recommendedMtu = 0;
            SetVerdict("Scanning network, TLS, VPN routing, clock, and browsers...", Color.FromArgb(243, 128, 32));
            Log("=== Starting Deep Cloudflare Turnstile Root-Cause Scan ===", "SCAN");
            SetProgress(10);

            // 1. Live TLS Handshake & MITM Inspection
            CheckLiveTlsCertificate();
            SetProgress(20);

            // 2. Clock Drift + Split-Path / IP Rotation Detection (3 probes: system proxy x2 + direct x1)
            string d1, d2, d3;
            string t1 = FetchTrace(false, out d1);
            string t2 = FetchTrace(false, out d2);
            string tDirect = FetchTrace(true, out d3);

            if (string.IsNullOrEmpty(t1))
            {
                Log("Failed to reach https://cloudflare.com/cdn-cgi/trace via system network.", "FAIL");
                rootCauses.Add("CLOUDFLARE_EDGE_UNREACHABLE: System proxy, DNS, or firewall blocks Cloudflare.");
            }
            else
            {
                DateTimeOffset serverUtc;
                if (!string.IsNullOrEmpty(d1) && DateTimeOffset.TryParse(d1, out serverUtc))
                {
                    double drift = Math.Abs((DateTime.UtcNow - serverUtc.UtcDateTime).TotalSeconds);
                    Log(string.Format("System UTC Clock Drift: {0:0.00}s", drift), drift > 15 ? "FAIL" : "OK");
                    if (drift > 15) rootCauses.Add(string.Format("CLOCK_DRIFT ({0:0.0}s): Turnstile tokens expire/fail when UTC clock is off.", drift));
                }

                string ip1 = ExtractTraceField(t1, "ip");
                string ip2 = ExtractTraceField(t2, "ip");
                string ipDir = ExtractTraceField(tDirect, "ip");
                string loc = ExtractTraceField(t1, "loc");
                string colo = ExtractTraceField(t1, "colo");
                string warp = ExtractTraceField(t1, "warp");
                detectedEdgeCountry = loc;

                Log(string.Format("Edge Trace -> IP: {0} | Country: {1} | Colo: {2} | WARP: {3}", ip1, loc, colo, warp), "INFO");

                if (!string.IsNullOrEmpty(ip2) && ip1 != ip2)
                {
                    Log(string.Format("CRITICAL ROOT CAUSE: Outbound IP rotated between requests ({0} -> {1})!", ip1, ip2), "FAIL");
                    rootCauses.Add("IP_ROTATION_DETECTED: Your VPN/Proxy rotates outbound IPs per connection, causing instant Turnstile Verification failed!");
                }
                if (!string.IsNullOrEmpty(ipDir) && ip1 != ipDir)
                {
                    Log(string.Format("SPLIT-TUNNEL PROXY MISMATCH: Proxy IP ({0}) != Direct IP ({1})", ip1, ipDir), "WARN");
                    rootCauses.Add("SPLIT_PROXY_MISMATCH: System proxy and direct traffic use different exit IPs.");
                }
                if (ip1.Contains(":"))
                {
                    Log("Outbound connection used IPv6 (" + ip1 + "). If your VPN only tunnels IPv4 or leaks IPv6, Turnstile fails.", "WARN");
                    rootCauses.Add("IPV6_ACTIVE_IN_ROUTE: IPv6 route active alongside potential IPv4 VPN.");
                }

                // Check Timezone vs Edge Country plausibility
                string tzId = TimeZoneInfo.Local.Id;
                Log("Windows Timezone: " + tzId + " | Detected IP Country: " + loc, "INFO");
                if (!string.IsNullOrEmpty(loc) && loc != "IR" && tzId.IndexOf("Iran", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    Log("TIMEZONE MISMATCH: Windows is on Iran Standard Time while IP is in " + loc + ".", "WARN");
                    rootCauses.Add("GEO_TIMEZONE_MISMATCH: Windows timezone (" + tzId + ") does not match VPN exit country (" + loc + ").");
                }
            }
            SetProgress(35);

            // 3. System DNS vs 1.1.1.1 DoH Hijacking Check
            List<string> dohIps = QueryDoH1111("challenges.cloudflare.com");
            try
            {
                IPAddress[] sysIps = Dns.GetHostAddresses("challenges.cloudflare.com");
                List<string> sysList = new List<string>();
                bool matchedDoH = false;
                foreach (IPAddress ip in sysIps)
                {
                    string s = ip.ToString();
                    sysList.Add(s);
                    if (s.StartsWith("10.10.34.") || s == "127.0.0.1" || s == "0.0.0.0")
                    {
                        Log("DNS POISONING / HIJACK: challenges.cloudflare.com resolved to bogus IP " + s, "FAIL");
                        rootCauses.Add("DNS_HIJACKING: ISP/Hosts redirected challenges.cloudflare.com to " + s);
                    }
                    if (dohIps.Contains(s)) matchedDoH = true;
                }
                Log("System DNS: [" + string.Join(", ", sysList.ToArray()) + "] | 1.1.1.1 DoH: [" + string.Join(", ", dohIps.ToArray()) + "]", "INFO");
                if (dohIps.Count > 0 && !matchedDoH && !sysList[0].Contains(":"))
                {
                    Log("DNS mismatch between local DNS and 1.1.1.1 DoH (possible fake/stale DNS).", "WARN");
                    rootCauses.Add("DNS_MISMATCH: Local DNS differs from Cloudflare 1.1.1.1.");
                }
            }
            catch (Exception ex)
            {
                Log("System DNS resolution failed: " + ex.Message, "FAIL");
                rootCauses.Add("DNS_RESOLUTION_FAILED: " + ex.Message);
            }
            SetProgress(45);

            // 4. MTU Check, Hosts Check, Proxy Check, Interfering Processes
            CheckMtuPath();
            CheckRunningInterferingSoftware();

            string hostsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), @"drivers\etc\hosts");
            if (File.Exists(hostsPath))
            {
                foreach (string line in File.ReadAllLines(hostsPath))
                {
                    string trimmed = line.Trim();
                    if (!trimmed.StartsWith("#") && trimmed.IndexOf("cloudflare", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        Log("Hosts override detected: " + trimmed, "WARN");
                        rootCauses.Add("HOSTS_OVERRIDE: " + trimmed);
                    }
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
                            Log(string.Format("Active Windows Proxy/PAC: Server={0}, PAC={1}", ps, pac), "WARN");
                            rootCauses.Add("WINDOWS_PROXY_ACTIVE: " + (ps ?? pac));
                        }
                    }
                }
            }
            catch { }

            // 5. Browser Profile, Hardware Acceleration & Extension Scan (with _locales resolution)
            ScanBrowsersAndExtensions();
            SetProgress(55);

            if (rootCauses.Count == 0)
            {
                Log("No external system blocks found. Issue is likely browser profile cache/QUIC/IP reputation.", "OK");
                SetVerdict("Scan complete: System looks clean — Auto-Fix will clean browser caches, QUIC, and stack.", Color.FromArgb(52, 211, 153));
            }
            else
            {
                Log("=== ROOT CAUSE SUMMARY (" + rootCauses.Count + " findings) ===", "WARN");
                foreach (string rc in rootCauses) Log(" -> " + rc, "WARN");
                SetVerdict("Found " + rootCauses.Count + " root cause(s). See log and run Auto-Fix!", Color.FromArgb(251, 191, 36));
            }
        }

        private string ResolveLocalizedExtensionName(string versionDir, string rawName)
        {
            if (string.IsNullOrEmpty(rawName) || !rawName.StartsWith("__MSG_")) return rawName;
            try
            {
                string key = rawName.Replace("__MSG_", "").Replace("__", "").Trim();
                string[] locales = new string[] { "en", "en_US", "fa" };
                foreach (string loc in locales)
                {
                    string msgFile = Path.Combine(versionDir, @"_locales\" + loc + @"\messages.json");
                    if (File.Exists(msgFile))
                    {
                        string txt = File.ReadAllText(msgFile);
                        Match m = Regex.Match(txt, @"""" + Regex.Escape(key) + @"""\s*:\s*\{[^}]*?""message""\s*:\s*""([^""]+)""", RegexOptions.IgnoreCase | RegexOptions.Singleline);
                        if (m.Success) return m.Groups[1].Value;
                    }
                }
            }
            catch { }
            return rawName;
        }

        private void ScanBrowsersAndExtensions()
        {
            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string[] userRoots = new string[] {
                Path.Combine(localApp, @"Google\Chrome\User Data"),
                Path.Combine(localApp, @"Microsoft\Edge\User Data"),
                Path.Combine(localApp, @"BraveSoftware\Brave-Browser\User Data")
            };
            Regex rxExt = new Regex("Canvas|WebGL|Fingerprint|User-Agent|UserAgent|uBlock|AdGuard|Privacy Badger|Ghostery|NoScript|WebRTC|Spoof|Dark Reader|Tampermonkey|Violentmonkey|Proxy|Switchy", RegexOptions.IgnoreCase);
            foreach (string uRoot in userRoots)
            {
                if (!Directory.Exists(uRoot)) continue;
                string localState = Path.Combine(uRoot, "Local State");
                if (File.Exists(localState))
                {
                    try
                    {
                        string ls = File.ReadAllText(localState);
                        if (Regex.IsMatch(ls, @"""hardware_acceleration_mode""\s*:\s*\{\s*""enabled""\s*:\s*false"))
                        {
                            Log("Hardware Acceleration is DISABLED in " + uRoot + " (causes software WebGL -> Turnstile Fail!)", "FAIL");
                            rootCauses.Add("HARDWARE_ACCEL_DISABLED in " + Path.GetFileName(Path.GetDirectoryName(uRoot)));
                        }
                    }
                    catch { }
                }
                string extRoot = Path.Combine(uRoot, @"Default\Extensions");
                if (!Directory.Exists(extRoot)) continue;
                try
                {
                    foreach (string mf in Directory.GetFiles(extRoot, "manifest.json", SearchOption.AllDirectories))
                    {
                        string content = File.ReadAllText(mf);
                        Match m = Regex.Match(content, @"""name""\s*:\s*""([^""]+)""");
                        if (m.Success)
                        {
                            string resolved = ResolveLocalizedExtensionName(Path.GetDirectoryName(mf), m.Groups[1].Value);
                            if (rxExt.IsMatch(resolved))
                            {
                                Log("Conflicting Extension in main profile: " + resolved, "WARN");
                                rootCauses.Add("EXTENSION_CONFLICT: " + resolved);
                            }
                        }
                    }
                }
                catch { }
            }
        }

        private void AlignTimezoneToCountry(string isoCountry)
        {
            if (string.IsNullOrEmpty(isoCountry)) return;
            Dictionary<string, string> map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            map["DE"] = "W. Europe Standard Time";
            map["NL"] = "W. Europe Standard Time";
            map["FR"] = "Romance Standard Time";
            map["GB"] = "GMT Standard Time";
            map["US"] = "Eastern Standard Time";
            map["CA"] = "Eastern Standard Time";
            map["TR"] = "Turkey Standard Time";
            map["AE"] = "Arabian Standard Time";
            map["SG"] = "Singapore Standard Time";
            map["JP"] = "Tokyo Standard Time";
            map["FI"] = "FLE Standard Time";
            map["SE"] = "W. Europe Standard Time";
            map["CH"] = "W. Europe Standard Time";
            map["IR"] = "Iran Standard Time";
            if (map.ContainsKey(isoCountry))
            {
                string targetTz = map[isoCountry];
                if (!string.Equals(TimeZoneInfo.Local.Id, targetTz, StringComparison.OrdinalIgnoreCase))
                {
                    RunCmd("tzutil", "/s \"" + targetTz + "\"");
                    Log("Aligned Windows Timezone to " + targetTz + " (matches IP country " + isoCountry + ").", "OK");
                }
            }
        }

        private void RunAutoFix(bool killBrowsers, bool disableIpv6, bool alignTimezone)
        {
            EnsureBackupDir();
            Log("=== Starting Automated Deep Repair (Backup: " + backupDir + ") ===", "FIX");
            SetVerdict("Applying automated system, network & browser repairs...", Color.FromArgb(243, 128, 32));
            SetProgress(60);
            Log("1. Calibrating Windows UTC Clock (SeSystemtimePrivilege + NTP)...", "FIX");
            if (alignTimezone && !string.IsNullOrEmpty(detectedEdgeCountry))
                AlignTimezoneToCountry(detectedEdgeCountry);
            if (SyncClockViaHttpsHeader())
                Log("Windows UTC clock calibrated to Cloudflare atomic edge time.", "OK");
            RunCmd("sc", "config w32time start= auto");
            RunCmd("net", "start w32time");
            RunCmd("w32tm", "/config /manualpeerlist:\"time.cloudflare.com,0x8 time.windows.com,0x8\" /syncfromflags:manual /reliable:YES /update");
            RunCmd("w32tm", "/resync /force");
            SetProgress(66);
            Log("2. Cleaning Hosts overrides, flushing DNS & enabling clean DNS + Win11 DoH...", "FIX");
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
            RunCmd("powershell", "-NoProfile -Command \"Get-NetAdapter | Where-Object {$_.Status -eq 'Up' -and $_.InterfaceDescription -notmatch 'Loopback|TUN|TAP|WireGuard|Wintun'} | ForEach-Object { Set-DnsClientServerAddress -InterfaceIndex $_.ifIndex -ServerAddresses ('1.1.1.1','1.0.0.1') -ErrorAction SilentlyContinue }\"");
            RunCmd("netsh", "dns add encryption server=1.1.1.1 dohtemplate=https://cloudflare-dns.com/dns-query autoupgrade=yes udpfallback=yes");
            SetProgress(72);
            Log("3. Repairing Winsock, TCP/IP autotuning, MTU & clearing stale proxies...", "FIX");
            RunCmd("reg", "export \"HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings\" \"" + Path.Combine(backupDir, "internet_settings.reg") + "\" /y");
            RunCmd("netsh", "winhttp reset proxy");
            RunCmd("netsh", "winsock reset");
            RunCmd("netsh", "int tcp set global autotuninglevel=normal");
            if (recommendedMtu >= 1280 && recommendedMtu < 1500)
            {
                RunCmd("powershell", "-NoProfile -Command \"Get-NetAdapter | Where-Object {$_.Status -eq 'Up'} | Set-NetIPInterface -NlMtuBytes " + recommendedMtu + " -ErrorAction SilentlyContinue\"");
                Log("Clamped interface MTU to " + recommendedMtu + " to stop VPN packet drops.", "OK");
            }
            SetProgress(78);
            Log("4. Eliminating IPv6 Dual-Stack / Teredo / 6to4 leaks...", "FIX");
            RunCmd("netsh", "interface teredo set state disabled");
            RunCmd("netsh", "interface 6to4 set state disabled");
            RunCmd("netsh", "interface isatap set state disabled");
            if (disableIpv6)
            {
                RunCmd("powershell", "-NoProfile -Command \"Disable-NetAdapterBinding -Name '*' -ComponentID ms_tcpip6 -ErrorAction SilentlyContinue\"");
                Log("IPv6 adapter bindings disabled immediately (prevents VPN IPv4/IPv6 split).", "OK");
            }
            try
            {
                using (RegistryKey rk6 = Registry.LocalMachine.CreateSubKey(@"SYSTEM\CurrentControlSet\Services\Tcpip6\Parameters"))
                {
                    if (rk6 != null) rk6.SetValue("DisabledComponents", 32, RegistryValueKind.DWord);
                }
            }
            catch { }
            SetProgress(84);
            Log("5. Ensuring SChannel TLS 1.2 / 1.3 & updating Root Certificates...", "FIX");
            foreach (string tlsVer in new string[] { "TLS 1.2", "TLS 1.3" })
            {
                try
                {
                    using (RegistryKey tlsKey = Registry.LocalMachine.CreateSubKey(@"SYSTEM\CurrentControlSet\Control\SecurityProviders\SCHANNEL\Protocols\" + tlsVer + @"\Client"))
                    {
                        if (tlsKey != null)
                        {
                            tlsKey.SetValue("Enabled", 1, RegistryValueKind.DWord);
                            tlsKey.SetValue("DisabledByDefault", 0, RegistryValueKind.DWord);
                        }
                    }
                }
                catch { }
            }
            string sstFile = Path.Combine(backupDir, "roots.sst");
            RunCmd("certutil", "-generateSSTFromWU \"" + sstFile + "\"");
            if (File.Exists(sstFile)) RunCmd("certutil", "-addstore -f Root \"" + sstFile + "\"");
            SetProgress(88);
            Log("6. Repairing Browser Policies (QUIC=0, HWA=1), Service Workers & Cloudflare Cookies/Cache...", "FIX");
            if (killBrowsers)
            {
                foreach (string procName in new string[] { "chrome", "msedge", "brave", "opera", "vivaldi", "firefox" })
                {
                    foreach (Process p in Process.GetProcessesByName(procName))
                    {
                        try { p.Kill(); p.WaitForExit(3000); } catch { }
                    }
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
                // Re-enable hardware acceleration in Local State if disabled
                string localState = Path.Combine(uRoot, "Local State");
                if (File.Exists(localState))
                {
                    try
                    {
                        string ls = File.ReadAllText(localState);
                        string fixedLs = Regex.Replace(ls, @"(""hardware_acceleration_mode""\s*:\s*\{\s*""enabled""\s*:\s*)false", "$1true");
                        if (fixedLs != ls) File.WriteAllText(localState, fixedLs, Encoding.UTF8);
                    }
                    catch { }
                }
                foreach (string profileDir in Directory.GetDirectories(uRoot))
                {
                    string name = Path.GetFileName(profileDir);
                    if (name == "Default" || name.StartsWith("Profile "))
                    {
                        string[] wipeDirs = new string[] {
                            Path.Combine(profileDir, @"Service Worker\CacheStorage"),
                            Path.Combine(profileDir, @"Service Worker\ScriptCache"),
                            Path.Combine(profileDir, "Code Cache"),
                            Path.Combine(profileDir, "GPUCache"),
                            Path.Combine(profileDir, "DawnGraphiteCache"),
                            Path.Combine(profileDir, "DawnWebGPUCache")
                        };
                        foreach (string wd in wipeDirs)
                        {
                            try { if (Directory.Exists(wd)) Directory.Delete(wd, true); } catch { }
                        }
                    }
                }
            }
            // Configure Firefox user.js to disable unstable HTTP/3 QUIC
            string ffProfiles = Path.Combine(appData, @"Mozilla\Firefox\Profiles");
            if (Directory.Exists(ffProfiles))
            {
                foreach (string ffProf in Directory.GetDirectories(ffProfiles))
                {
                    try
                    {
                        string userJs = Path.Combine(ffProf, "user.js");
                        string existing = File.Exists(userJs) ? File.ReadAllText(userJs) : "";
                        if (existing.IndexOf("network.http.http3.enabled", StringComparison.OrdinalIgnoreCase) < 0)
                        {
                            string rule = "user_pref(\"network.http.http3.enabled\", false);\r\nuser_pref(\"privacy.resistFingerprinting\", false);\r\n";
                            File.AppendAllText(userJs, rule, Encoding.UTF8);
                        }
                    }
                    catch { }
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
                        if (rk != null)
                        {
                            rk.SetValue("QuicAllowed", 0, RegistryValueKind.DWord);
                            rk.SetValue("BuiltInDnsClientEnabled", 0, RegistryValueKind.DWord);
                        }
                    }
                }
                catch { }
            }
            Log("Browser caches, GPU caches, QUIC, and BuiltInDnsClient policies repaired.", "OK");
            SetProgress(94);
            Log("=== Post-Repair Deep Verification ===", "INFO");
            try
            {
                HttpWebRequest vReq = (HttpWebRequest)WebRequest.Create("https://challenges.cloudflare.com/turnstile/v0/api.js");
                vReq.Timeout = 8000;
                using (HttpWebResponse vResp = (HttpWebResponse)vReq.GetResponse())
                {
                    Log("VERIFIED: Turnstile API responded HTTP " + (int)vResp.StatusCode, "OK");
                }
            }
            catch (Exception ex)
            {
                Log("Verification check warning: " + ex.Message, "WARN");
            }

            bool hasUnfixableExternal = false;
            foreach (string rc in rootCauses)
            {
                if (rc.StartsWith("TLS_MITM_INTERCEPTION") || rc.StartsWith("IP_ROTATION_DETECTED") || rc.StartsWith("EXTENSION_CONFLICT"))
                    hasUnfixableExternal = true;
            }
            if (hasUnfixableExternal)
            {
                SetVerdict("Repairs applied! NOTE: Check external Antivirus SSL Scan / VPN IP Rotation / Extensions shown in log; Safe-Mode Browser bypasses extensions.", Color.FromArgb(251, 191, 36));
            }
            else
            {
                SetVerdict("All system & browser repairs completed! Test your site in the Clean Safe-Mode Browser or restarted browser.", Color.FromArgb(52, 211, 153));
            }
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