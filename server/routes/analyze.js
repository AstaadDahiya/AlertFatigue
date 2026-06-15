import { Router } from 'express';
import * as splunk from '../services/splunk.js';

export const analyzeRouter = Router();

// ─── Mock Data for Demo Mode ────────────────────────────────────────────────

function generateMockData() {
  const alertGroups = [
    {
      alertName: 'Brute Force Access Behavior Detected',
      count: 1847,
      srcIps: ['10.0.12.55', '10.0.12.56', '10.0.12.57'],
      firstSeen: '2026-06-08T02:15:00Z',
      lastSeen: '2026-06-15T14:30:00Z',
      timePattern: 'Consistent every 2h — automated scanner',
      classification: 'FALSE_POSITIVE',
      confidence: 0.94,
      reason: 'Highly regular pattern from internal vulnerability scanner IPs. Consistent 2-hour intervals indicate automated scanning, not actual brute force.',
      suppressionSpl: 'NOT (src_ip IN ("10.0.12.55", "10.0.12.56", "10.0.12.57") AND alert_name="Brute Force Access Behavior Detected")',
    },
    {
      alertName: 'Suspicious DNS Query Volume',
      count: 1203,
      srcIps: ['10.0.5.100', '10.0.5.101'],
      firstSeen: '2026-06-09T08:00:00Z',
      lastSeen: '2026-06-15T13:45:00Z',
      timePattern: 'Business hours spike — DNS monitoring tool',
      classification: 'FALSE_POSITIVE',
      confidence: 0.91,
      reason: 'DNS queries originate from known monitoring infrastructure. Volume spikes correlate with business hours when monitoring is most active.',
      suppressionSpl: 'NOT (src_ip IN ("10.0.5.100", "10.0.5.101") AND alert_name="Suspicious DNS Query Volume")',
    },
    {
      alertName: 'Potential Data Exfiltration via HTTP',
      count: 342,
      srcIps: ['192.168.1.44', '10.20.30.40'],
      firstSeen: '2026-06-12T23:14:00Z',
      lastSeen: '2026-06-15T03:22:00Z',
      timePattern: 'Late night bursts — unusual timing',
      classification: 'TRUE_POSITIVE',
      confidence: 0.87,
      reason: 'Large HTTP POST requests to external IPs during off-hours from a developer workstation. Data volumes and timing are inconsistent with normal backup activity.',
      suppressionSpl: null,
    },
    {
      alertName: 'Failed SSH Login Attempts',
      count: 956,
      srcIps: ['10.0.1.10', '10.0.1.11', '10.0.1.12', '10.0.1.13', '10.0.1.14'],
      firstSeen: '2026-06-07T00:00:00Z',
      lastSeen: '2026-06-15T14:00:00Z',
      timePattern: 'Every 30 min — config management tool',
      classification: 'FALSE_POSITIVE',
      confidence: 0.96,
      reason: 'SSH attempts from Ansible/Puppet management nodes using an expired service account. Regular 30-minute interval matches configuration management schedule.',
      suppressionSpl: 'NOT (src_ip IN ("10.0.1.10", "10.0.1.11", "10.0.1.12", "10.0.1.13", "10.0.1.14") AND alert_name="Failed SSH Login Attempts")',
    },
    {
      alertName: 'Malware Detected on Endpoint',
      count: 23,
      srcIps: ['192.168.5.88'],
      firstSeen: '2026-06-14T16:30:00Z',
      lastSeen: '2026-06-15T09:15:00Z',
      timePattern: 'Intermittent bursts — active infection',
      classification: 'TRUE_POSITIVE',
      confidence: 0.95,
      reason: 'Multiple malware signatures detected from a single endpoint with escalating frequency. Behavioral pattern suggests active infection with C2 communication attempts.',
      suppressionSpl: null,
    },
    {
      alertName: 'Anomalous Network Traffic Pattern',
      count: 678,
      srcIps: ['10.0.8.200', '10.0.8.201', '10.0.9.50'],
      firstSeen: '2026-06-10T06:00:00Z',
      lastSeen: '2026-06-15T12:00:00Z',
      timePattern: 'Daily at 6 AM — backup window',
      classification: 'FALSE_POSITIVE',
      confidence: 0.89,
      reason: 'Traffic spikes coincide precisely with the scheduled backup window. Source IPs belong to backup infrastructure. Volume is consistent with expected backup data transfer.',
      suppressionSpl: 'NOT (src_ip IN ("10.0.8.200", "10.0.8.201", "10.0.9.50") AND alert_name="Anomalous Network Traffic Pattern")',
    },
    {
      alertName: 'Privilege Escalation Attempt',
      count: 89,
      srcIps: ['172.16.0.33', '172.16.0.34'],
      firstSeen: '2026-06-13T11:20:00Z',
      lastSeen: '2026-06-15T10:45:00Z',
      timePattern: 'Sporadic — needs investigation',
      classification: 'REVIEW_NEEDED',
      confidence: 0.52,
      reason: 'Mixed signals: some attempts match known admin activity patterns, but the frequency has increased recently. Source IPs are developer machines with legitimate sudo access, but the timing is unusual.',
      suppressionSpl: null,
    },
    {
      alertName: 'TLS Certificate Expiry Warning',
      count: 2340,
      srcIps: ['10.0.0.1', '10.0.0.2', '10.0.0.3', '10.0.0.4'],
      firstSeen: '2026-06-01T00:00:00Z',
      lastSeen: '2026-06-15T14:30:00Z',
      timePattern: 'Every 15 min — cert monitoring',
      classification: 'FALSE_POSITIVE',
      confidence: 0.98,
      reason: 'Certificate monitoring system generating alerts for known certificates in the renewal pipeline. All certs have renewal tickets already created. Alert volume is from monitoring frequency, not new issues.',
      suppressionSpl: 'NOT (alert_name="TLS Certificate Expiry Warning" AND src_ip IN ("10.0.0.1", "10.0.0.2", "10.0.0.3", "10.0.0.4"))',
    },
    {
      alertName: 'Unauthorized Cloud API Access',
      count: 156,
      srcIps: ['203.0.113.45', '198.51.100.22'],
      firstSeen: '2026-06-13T02:00:00Z',
      lastSeen: '2026-06-15T08:30:00Z',
      timePattern: 'Off-hours from external IPs',
      classification: 'TRUE_POSITIVE',
      confidence: 0.91,
      reason: 'API access attempts from external IPs not in the organization\'s known range. Access patterns target sensitive endpoints during off-hours. Geographic location is inconsistent with employee base.',
      suppressionSpl: null,
    },
    {
      alertName: 'Windows Event Log Cleared',
      count: 412,
      srcIps: ['10.0.3.25', '10.0.3.26', '10.0.3.27'],
      firstSeen: '2026-06-08T00:00:00Z',
      lastSeen: '2026-06-15T00:00:00Z',
      timePattern: 'Weekly Sunday midnight — maintenance',
      classification: 'FALSE_POSITIVE',
      confidence: 0.92,
      reason: 'Log rotation occurs weekly during the Sunday midnight maintenance window. Source machines are domain controllers with scheduled log management policies.',
      suppressionSpl: 'NOT (src_ip IN ("10.0.3.25", "10.0.3.26", "10.0.3.27") AND alert_name="Windows Event Log Cleared")',
    },
    {
      alertName: 'Outbound Connection to Known Bad IP',
      count: 45,
      srcIps: ['192.168.2.110'],
      firstSeen: '2026-06-14T20:00:00Z',
      lastSeen: '2026-06-15T13:00:00Z',
      timePattern: 'Increasing frequency — active threat',
      classification: 'TRUE_POSITIVE',
      confidence: 0.93,
      reason: 'Workstation making repeated connections to a known C2 server IP. Connection frequency is increasing, suggesting active compromise with escalating activity.',
      suppressionSpl: null,
    },
    {
      alertName: 'Port Scan Detected',
      count: 534,
      srcIps: ['10.0.20.5'],
      firstSeen: '2026-06-07T09:00:00Z',
      lastSeen: '2026-06-15T09:00:00Z',
      timePattern: 'Daily at 9 AM — Nessus scan',
      classification: 'FALSE_POSITIVE',
      confidence: 0.97,
      reason: 'Port scan activity originates from the registered Nessus vulnerability scanner. Scans occur at the same time daily, consistent with the scheduled scan policy.',
      suppressionSpl: 'NOT (src_ip="10.0.20.5" AND alert_name="Port Scan Detected")',
    },
  ];

  return alertGroups;
}

// ─── POST /api/analyze ──────────────────────────────────────────────────────

analyzeRouter.post('/analyze', async (req, res) => {
  try {
    let alertGroups;

    if (splunk.isConfigured()) {
      // ── Live Mode: Query Splunk ──
      console.log('📡 Running Splunk analysis (live mode)...');

      // Step 1: Get alert aggregation
      const aggregation = await splunk.runQuery(
        'index=notable | stats count, values(src_ip) as src_ips, earliest(_time) as first_seen, latest(_time) as last_seen by alert_name | sort -count | head 50'
      );

      // Step 2: Get time distribution for each alert group
      alertGroups = await Promise.all(
        aggregation.map(async (row) => {
          const timeData = await splunk.runQuery(
            `index=notable alert_name="${row.alert_name}" | timechart span=2h count`
          );

          const summary = {
            alertName: row.alert_name,
            count: parseInt(row.count, 10),
            srcIps: typeof row.src_ips === 'string' ? row.src_ips.split(',').map(s => s.trim()) : (row.src_ips || []),
            firstSeen: row.first_seen,
            lastSeen: row.last_seen,
            timeDistribution: timeData,
          };

          // Step 3: Classify with Foundation-Sec
          try {
            const result = await splunk.classifyAlertGroup(summary);
            return {
              ...summary,
              timePattern: describeTimePattern(timeData),
              classification: result.classification,
              confidence: result.confidence,
              reason: result.reason,
              suppressionSpl: result.suppression_spl,
            };
          } catch (classErr) {
            console.error(`Classification failed for ${summary.alertName}:`, classErr.message);
            return {
              ...summary,
              timePattern: describeTimePattern(timeData),
              classification: 'REVIEW_NEEDED',
              confidence: 0.0,
              reason: `Classification error: ${classErr.message}`,
              suppressionSpl: null,
            };
          }
        })
      );
    } else {
      // ── Demo Mode: Return mock data ──
      console.log('🎭 Running in demo mode (no Splunk configured)...');

      // Simulate processing delay for realistic UX
      await new Promise(r => setTimeout(r, 2000));
      alertGroups = generateMockData();
    }

    // Step 4: Aggregate statistics
    const totalAlerts = alertGroups.reduce((sum, g) => sum + g.count, 0);
    const falsePositives = alertGroups.filter(g => g.classification === 'FALSE_POSITIVE');
    const suppressibleCount = falsePositives.length;
    const suppressibleVolume = falsePositives.reduce((sum, g) => sum + g.count, 0);
    const volumeReduction = totalAlerts > 0
      ? Math.round((suppressibleVolume / totalAlerts) * 100)
      : 0;

    res.json({
      alertGroups,
      summary: {
        totalAnalyzed: alertGroups.length,
        suppressible: suppressibleCount,
        truePositives: alertGroups.filter(g => g.classification === 'TRUE_POSITIVE').length,
        reviewNeeded: alertGroups.filter(g => g.classification === 'REVIEW_NEEDED').length,
        volumeReduction,
        totalAlertCount: totalAlerts,
        suppressibleAlertCount: suppressibleVolume,
      },
    });
  } catch (err) {
    console.error('Analysis failed:', err);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/save-rule ────────────────────────────────────────────────────

analyzeRouter.post('/save-rule', async (req, res) => {
  try {
    const { saved_search_name, suppression_spl } = req.body;

    if (!saved_search_name || !suppression_spl) {
      return res.status(400).json({ error: 'saved_search_name and suppression_spl are required' });
    }

    if (!splunk.isConfigured()) {
      // Demo mode — simulate success
      await new Promise(r => setTimeout(r, 800));
      return res.json({
        success: true,
        message: `[Demo] Suppression rule saved to "${saved_search_name}"`,
        demo: true,
      });
    }

    const result = await splunk.updateSavedSearch(saved_search_name, suppression_spl);
    res.json({
      success: true,
      message: `Suppression rule applied to "${result.name}"`,
      updatedSearch: result.updatedSearch,
    });
  } catch (err) {
    console.error('Save rule failed:', err);
    res.status(500).json({ error: err.message });
  }
});

// ─── Helpers ────────────────────────────────────────────────────────────────

function describeTimePattern(timeData) {
  if (!timeData || timeData.length === 0) return 'No data';

  const counts = timeData.map(d => parseInt(d.count || 0, 10));
  const max = Math.max(...counts);
  const min = Math.min(...counts);
  const avg = counts.reduce((a, b) => a + b, 0) / counts.length;

  const variance = counts.reduce((sum, c) => sum + Math.pow(c - avg, 2), 0) / counts.length;
  const stdDev = Math.sqrt(variance);
  const cv = avg > 0 ? stdDev / avg : 0;

  if (cv < 0.3) return 'Highly regular pattern — likely automated';
  if (cv < 0.6) return 'Semi-regular pattern — periodic activity';
  return 'Irregular/bursty pattern — investigate further';
}
