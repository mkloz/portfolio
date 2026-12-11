// Positioned text in the approved Open plans screen: x, y, text, style, optional right alignment.
export const interfaceText = [
  [155, 44, 'Search groups or activities…', 'font:400 8.5px/11px var(--text);color:#8d8d8d'],
  [704, 44, 'Sort', 'font:400 8.5px/11px var(--text);color:#a5a5a5'],
  [724, 44, 'Recommended', 'font:700 8.5px/11px var(--text)'],
  [826, 44, 'Filters', 'font:500 8.5px/11px var(--text)'],
  [133, 133, 'Open plans', 'font:800 20px/22px var(--text);letter-spacing:-.015em'],
  [133, 159, 'Ranked for your profile, with the strongest fit first.', 'font:400 9px/12px var(--text);color:#a8a8a8'],
  [857, 158, '5 openings', 'font:600 9.5px/12px var(--text)', 1],
  [162, 197, 'Sports', 'font:600 8px/10px var(--text);text-shadow:0 1px 6px rgba(0,0,0,.55)'],
  [538, 195, '88%', 'font:700 12px/14px var(--text);text-shadow:0 1px 6px rgba(0,0,0,.55)', 1],
  [538, 210, 'fit', 'font:400 7px/9px var(--text);color:#d6d6d6;text-shadow:0 1px 5px rgba(0,0,0,.6)', 1],
  [147, 348, 'Riverside hoops', 'font:800 23px/26px var(--text);letter-spacing:-.015em'],
  [147, 383, 'This activity is in the city shown on your profile.', 'font:400 9.5px/12px var(--text);color:#d2d2d2'],
  [161, 417, 'Sat • Oct 31 • 6:30 PM', 'font:600 7.8px/10px var(--text);color:#e2e2e2'],
  [161, 433, '2 joined • 4 left', 'font:600 7.8px/10px var(--text);color:#e2e2e2'],
  [360, 417, 'London', 'font:600 7.8px/10px var(--text);color:#e2e2e2'],
  [360, 433, 'Free', 'font:600 7.8px/10px var(--text);color:#e2e2e2'],
  [590, 197, 'Tech', 'font:600 8px/10px var(--text);text-shadow:0 1px 6px rgba(0,0,0,.55)'],
  [843, 195, '84%', 'font:700 12px/14px var(--text);text-shadow:0 1px 6px rgba(0,0,0,.55)', 1],
  [843, 210, 'fit', 'font:400 7px/9px var(--text);color:#d6d6d6;text-shadow:0 1px 5px rgba(0,0,0,.6)', 1],
  [575, 348, 'Career switcher coffee', 'font:800 21px/26px var(--text);letter-spacing:-.015em'],
  [575, 383, 'Shared interest: Career growth.', 'font:400 9.5px/12px var(--text);color:#d2d2d2'],
  [590, 417, 'Tue • Nov 3 • 10:25 AM', 'font:600 7.8px/10px var(--text);color:#e2e2e2'],
  [590, 433, '2 joined • 4 left', 'font:600 7.8px/10px var(--text);color:#e2e2e2'],
  [727, 417, 'Shoreditch', 'font:600 7.8px/10px var(--text);color:#e2e2e2'],
  [727, 433, 'Free', 'font:600 7.8px/10px var(--text);color:#e2e2e2']
] as const;

export const interfaceFilters = [
  ['Near me', 145],
  ['Join now', 196],
  ['Soonest', 252],
  ['Newest', 301],
  ['Small groups', 349],
  ['Online', 416]
] as const;

export const interfaceButtons = [
  [482, 455, 56, 'Join', 'arrow'],
  [744, 455, 99, 'Request to join', 'send']
] as const;
