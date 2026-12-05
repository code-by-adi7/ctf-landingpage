export const CHALLENGES = [
  {
    id: 1,
    label: 'Flag 1 – Recon',
    mission: 'Cheap Locks',
    points: 100,
    placeholder: 'GTA6CTF{...}',
  },
  {
    id: 2,
    label: 'Flag 2 – Initial Access',
    mission: 'Back Door Entry',
    points: 150,
    placeholder: 'GTA6CTF{...}',
  },
  {
    id: 3,
    label: 'Flag 3 – Privilege Escalation',
    mission: 'Fake Plates',
    points: 250,
    placeholder: 'GTA6CTF{...}',
  },
  {
    id: 4,
    label: 'Flag 4 – Data Extraction',
    mission: 'Dirty Badge',
    points: 350,
    placeholder: 'GTA6CTF{...}',
  },
  {
    id: 5,
    label: 'Flag 5 – Final Breach',
    mission: "Smuggler's Dock",
    points: 600,
    placeholder: 'GTA6CTF{...}',
  },
]

export const TOTAL_POINTS = CHALLENGES.reduce((sum, c) => sum + c.points, 0)

export const RESOURCES = [
  {
    id: 'getting-started',
    title: 'Getting Started (PDF)',
    description: 'Participant briefing, scope, and how to connect to your isolated GTA 6 target machine.',
    content: [
      '1. Sign in with your participant account so your flag captures and Wanted Level are saved.',
      '2. Click "Open Target Website" under Set Up Your Environment to launch your isolated instance.',
      '3. Start with basic reconnaissance (Nmap port scan & browser Inspect/DevTools).',
      '4. Each solved stage drops a flag in GTA6CTF{...} format and a clue leading to the next system.',
    ],
  },
  {
    id: 'cheatsheet',
    title: 'Web Exploitation Cheatsheet',
    description: 'Quick reference for Nmap, DevTools, SQLi, IDOR, cookie tampering, and blind command injection.',
    content: [
      '• Port & Service Discovery: nmap -sV -p- <target-ip>',
      '• Inspect Source & Robots: Check /robots.txt, HTML comments, and network requests in DevTools.',
      '• Cookie Inspection: Use DevTools -> Application -> Cookies and atob() / btoa() in Console.',
      '• Blind Command Injection: Test time delays (sleep) and output redirection to static paths.',
    ],
  },
  {
    id: 'kali-setup',
    title: 'Tool Setup Guide (Kali)',
    description: 'Recommended minimal toolkit — only Nmap and a modern browser with DevTools are needed.',
    content: [
      '• Nmap: sudo apt update && sudo apt install -y nmap',
      '• Browser DevTools: Press F12 or Ctrl+Shift+I (Elements, Network, Application, Console tabs).',
      '• Optional CLI helper: curl -i <url> for inspecting raw HTTP headers and responses.',
    ],
  },
]
