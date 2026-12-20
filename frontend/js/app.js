/* =========================================
   EnhancedStrongSORT
   Phase 2.3 — Equipment and Room Integration
   Frontend prototype only
   ========================================= */

'use strict';

/* ---------- Navigation and icons ---------- */

var ICON = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  live: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><circle cx="12" cy="10" r="2"/>',
  equipment: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  locations: '<path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  alerts: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};

var VIEWS = [
  ['dashboard', 'Dashboard'],
  ['live', 'Live Tracking'],
  ['equipment', 'Equipment'],
  ['locations', 'Locations'],
  ['alerts', 'Alerts'],
  ['history', 'History']
];

var R = {};

var $ = function (selector) {
  return document.querySelector(selector);
};

/* ---------- Application data ---------- */

var EQUIPMENT_STORAGE_KEY = 'enhanced-strongsort-equipment-v1';

var EQ = [];
var ALERTS = [];
var HIST = [];
var DET = [];
var UNREG = [];
var IGN = {};

var FPS = 0;
var DEMO = false;
var addOpen = false;
var editingEquipmentId = '';
var eqMsg = '';
var REG = null;

var fq = {
  q: '',
  st: 'All',
  room: 'All rooms',
  zone: 'All zones'
};

var NOTE = '';
var signedIn = true;
var MISSING_MS = 60000;
var rt = 0;
var big = false;

/* ---------- Utility functions ---------- */

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c];
  });
}

function makeId(prefix) {
  return prefix + '-' + Date.now().toString(36) +
    '-' + Math.random().toString(36).slice(2, 7);
}

function nowT() {
  return new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit'
  });
}

function tm() {
  return nowT();
}

function roomApi() {
  return window.ETSRooms || null;
}

function getRooms() {
  var api = roomApi();

  if (!api || typeof api.getRooms !== 'function') {
    return [];
  }

  return api.getRooms();
}

function getActiveRooms() {
  var api = roomApi();

  if (!api || typeof api.getActiveRooms !== 'function') {
    return [];
  }

  return api.getActiveRooms();
}

function getRoom(roomId) {
  var api = roomApi();

  if (!api || typeof api.getRoomById !== 'function') {
    return null;
  }

  return api.getRoomById(roomId);
}

function getRoomName(roomId) {
  var room = getRoom(roomId);

  return room
    ? room.number + ' — ' + room.name
    : 'Unassigned';
}

function getRoomNumber(roomId) {
  var room = getRoom(roomId);
  return room ? room.number : '';
}

function getZoneName(zone) {
  return zone ? String(zone) : 'No zone assigned';
}

function isValidAssignment(roomId, zone) {
  var api = roomApi();

  if (!api || typeof api.isValidAssignment !== 'function') {
    return false;
  }

  return api.isValidAssignment(roomId, zone);
}

function saveEquipment() {
  try {
    localStorage.setItem(
      EQUIPMENT_STORAGE_KEY,
      JSON.stringify(EQ)
    );
  } catch (error) {
    console.warn('Equipment data could not be saved.', error);
  }
}

function loadEquipment() {
  try {
    var stored = localStorage.getItem(EQUIPMENT_STORAGE_KEY);

    if (!stored) {
      EQ = [];
      return;
    }

    var parsed = JSON.parse(stored);

    if (!Array.isArray(parsed)) {
      EQ = [];
      return;
    }

    EQ = parsed.map(function (item) {
      return {
        n: String(item.n || ''),
        id: String(item.id || ''),
        roomId: String(item.roomId || ''),
        zone: String(item.zone || ''),
        desk: String(item.desk || ''),
        st: String(item.st || 'Idle'),
        cur: String(item.cur || ''),
        seen: Number(item.seen || 0)
      };
    });

  } catch (error) {
    EQ = [];
    console.warn('Equipment data could not be loaded.', error);
  }
}

function saveState() {
  saveEquipment();
}

function roomZoneLabel(item) {
  var room = getRoom(item.roomId);

  if (!room) {
    return 'Unassigned';
  }

  return room.number + ' · ' +
    (item.zone ? item.zone : 'No zone assigned');
}

function locTxt(item) {
  var room = getRoom(item.roomId);

  if (!room) {
    return 'Unassigned';
  }

  var result = room.number + ' — ' + room.name;

  if (item.zone) {
    result += ' / ' + item.zone;
  }

  if (item.desk) {
    result += ' / ' + item.desk;
  }

  return result;
}

function find(id) {
  id = String(id || '').toLowerCase();

  for (var i = 0; i < EQ.length; i++) {
    if (EQ[i].id.toLowerCase() === id) {
      return EQ[i];
    }
  }

  return null;
}

function findUnregistered(id) {
  return UNREG.find(function (item) {
    return item.id.toLowerCase() === String(id).toLowerCase();
  });
}

function pill(status) {
  var classes = {
    'Needs review': 'p-rev',
    'Missing': 'p-mis',
    'In use': 'p-use',
    'Idle': 'p-idle',
    'Verified': 'p-ok'
  };

  return '<span class="pill ' +
    (classes[status] || 'p-idle') +
    '">' + esc(status) + '</span>';
}

function head(title, subtitle) {
  return '<div class="top"><div><h1>' +
    esc(title) +
    '</h1><div class="sub">' +
    esc(subtitle) +
    '</div></div></div>';
}

function open_() {
  return ALERTS.length;
}

/* ---------- Room and zone form options ---------- */

function roomOptions(selectedRoomId, includeUnassigned) {
  var rooms = getActiveRooms();

  var html = '';

  if (includeUnassigned) {
    html += '<option value=""' +
      (!selectedRoomId ? ' selected' : '') +
      '>Unassigned</option>';
  }

  if (!rooms.length) {
    html += '<option value="" disabled>No active rooms available</option>';
    return html;
  }

  rooms.forEach(function (room) {
    html += '<option value="' + esc(room.id) + '"' +
      (room.id === selectedRoomId ? ' selected' : '') +
      '>' + esc(room.number + ' — ' + room.name) +
      '</option>';
  });

  return html;
}

function zoneOptions(roomId, selectedZone, allowNone) {
  var room = getRoom(roomId);

  var html = '';

  if (allowNone) {
    html += '<option value=""' +
      (!selectedZone ? ' selected' : '') +
      '>No zone assigned</option>';
  }

  if (!room || !room.active) {
    return html;
  }

  room.zones.forEach(function (zone) {
    html += '<option value="' + esc(zone) + '"' +
      (zone === selectedZone ? ' selected' : '') +
      '>' + esc(zone) + '</option>';
  });

  return html;
}

function roomSelectMarkup(id, selectedRoomId, allowUnassigned) {
  return '<select id="' + id + '">' +
    roomOptions(selectedRoomId, allowUnassigned) +
    '</select>';
}

function zoneSelectMarkup(id, roomId, selectedZone) {
  return '<select id="' + id + '">' +
    zoneOptions(roomId, selectedZone, true) +
    '</select>';
}

function bindRoomZoneSelect(roomSelector, zoneSelector) {
  var roomSelect = $(roomSelector);
  var zoneSelect = $(zoneSelector);

  if (!roomSelect || !zoneSelect) return;

  roomSelect.onchange = function () {
    zoneSelect.innerHTML = zoneOptions(
      roomSelect.value,
      '',
      true
    );
  };
}

/* ---------- Equipment management ---------- */

function addEq(name, id, roomId, zone, desk, status, current) {
  name = String(name || '').trim();
  id = String(id || '').trim();
  roomId = String(roomId || '').trim();
  zone = String(zone || '').trim();
  desk = String(desk || '').trim();

  if (!name || !id) {
    return 'Enter the equipment name and ID.';
  }

  if (find(id)) {
    return 'ID ' + id + ' is already registered.';
  }

  if (!roomId) {
    return 'Select an active laboratory room.';
  }

  if (!isValidAssignment(roomId, zone)) {
    return 'Choose a valid zone belonging to the selected room.';
  }

  EQ.push({
    n: name,
    id: id,
    roomId: roomId,
    zone: zone,
    desk: desk,
    st: status || 'Idle',
    cur: current || '',
    seen: current ? Date.now() : 0
  });

  HIST.unshift([
    esc(id),
    'Registered',
    esc(name) + ' · ' + esc(locTxt({
      roomId: roomId,
      zone: zone,
      desk: desk
    })),
    nowT()
  ]);

  saveState();

  return '';
}

/* ---------- Edit equipment ---------- */

function editEquipment(item, name, id, roomId, zone, desk, status) {
  if (!item) {
    return 'Equipment record was not found.';
  }

  name = String(name || '').trim();
  id = String(id || '').trim();
  roomId = String(roomId || '').trim();
  zone = String(zone || '').trim();
  desk = String(desk || '').trim();
  status = String(status || 'Idle').trim();

  if (!name || !id) {
    return 'Enter the equipment name and ID.';
  }

  var duplicate = EQ.find(function (existing) {
    return existing !== item &&
      existing.id.toLowerCase() === id.toLowerCase();
  });

  if (duplicate) {
    return 'ID ' + id + ' is already registered to another item.';
  }

  if (!roomId) {
    return 'Select an active laboratory room.';
  }

  if (!isValidAssignment(roomId, zone)) {
    return 'Choose a valid zone belonging to the selected room.';
  }

  var oldName = item.n;
  var oldId = item.id;
  var oldLocation = locTxt(item);
  var oldStatus = item.st;

  var newLocation = locTxt({
    roomId: roomId,
    zone: zone,
    desk: desk
  });

  item.n = name;
  item.id = id;
  item.roomId = roomId;
  item.zone = zone;
  item.desk = desk;
  item.st = status;

  if (oldName !== name) {
    HIST.unshift([
      esc(id),
      'Equipment name changed',
      esc(oldName) + ' → ' + esc(name),
      nowT()
    ]);
  }

  if (oldId !== id) {
    HIST.unshift([
      esc(id),
      'Equipment ID changed',
      esc(oldId) + ' → ' + esc(id),
      nowT()
    ]);
  }

  if (oldLocation !== newLocation) {
    HIST.unshift([
      esc(id),
      'Assignment changed',
      esc(oldLocation) + ' → ' + esc(newLocation),
      nowT()
    ]);
  }

  if (oldStatus !== status) {
    HIST.unshift([
      esc(id),
      'Status changed',
      esc(oldStatus) + ' → ' + esc(status),
      nowT()
    ]);
  }

  saveState();

  return '';
}

function renderEquipmentForm() {
  var rooms = getActiveRooms();

  if (!rooms.length) {
    return '<div class="addp">' +
      '<p class="hint">You need to create an active laboratory room before registering equipment.</p>' +
      '<a class="btn go" href="#rooms">Go to Rooms &amp; Cameras</a>' +
      '</div>';
  }

  var firstRoom = rooms[0];

  return '<div class="addp"><div class="g4">' +

    '<label class="fld"><span>Equipment name</span>' +
      '<input id="an" maxlength="120" placeholder="e.g. Desktop Computer"></label>' +

    '<label class="fld"><span>Equipment ID</span>' +
      '<input id="ai" maxlength="80" placeholder="e.g. PC-001"></label>' +

    '<label class="fld"><span>Assigned room</span>' +
      roomSelectMarkup('aroom', firstRoom.id, false) +
    '</label>' +

    '<label class="fld"><span>Assigned zone (optional)</span>' +
      zoneSelectMarkup('az', firstRoom.id, '') +
    '</label>' +

    '<label class="fld"><span>Location detail (optional)</span>' +
      '<input id="ad" maxlength="100" placeholder="e.g. Desk 1"></label>' +

    '</div>' +
    '<div class="msg err" id="am" role="alert"></div>' +
    '<button type="button" class="go" id="as">Save</button> ' +
    '<button type="button" id="ac">Cancel</button>' +
    '</div>';
}

function renderEditEquipmentForm(item) {
  if (!item) {
    return '';
  }

  var rooms = getActiveRooms();

  var roomMarkup = roomOptions(item.roomId, false);

  /*
   * If the equipment belongs to an inactive room,
   * show that existing assignment so the user knows
   * why an active room must be selected before saving.
   */
  var currentRoom = getRoom(item.roomId);

  if (
    currentRoom &&
    !currentRoom.active &&
    item.roomId
  ) {
    roomMarkup =
      '<option value="' + esc(item.roomId) + '" selected>' +
        esc(currentRoom.number + ' — ' + currentRoom.name + ' (Inactive)') +
      '</option>' +
      roomMarkup;
  }

  if (!rooms.length) {
    return '<div class="addp">' +
      '<p class="hint">There are no active rooms available. Activate or create a room before editing this equipment assignment.</p>' +
      '</div>';
  }

  return '<div class="addp" id="editEquipmentForm">' +
    '<h3>Edit Equipment — ' + esc(item.id) + '</h3>' +

    '<div class="g4">' +

      '<label class="fld"><span>Equipment name</span>' +
        '<input id="en" maxlength="120" value="' + esc(item.n) + '">' +
      '</label>' +

      '<label class="fld"><span>Equipment ID</span>' +
        '<input id="ei" maxlength="80" value="' + esc(item.id) + '">' +
      '</label>' +

      '<label class="fld"><span>Assigned room</span>' +
        '<select id="eroom">' + roomMarkup + '</select>' +
      '</label>' +

      '<label class="fld"><span>Assigned zone</span>' +
        zoneSelectMarkup('ez', item.roomId, item.zone) +
      '</label>' +

      '<label class="fld"><span>Location detail</span>' +
        '<input id="ed" maxlength="100" value="' + esc(item.desk) + '" placeholder="e.g. Desk 1">' +
      '</label>' +

      '<label class="fld"><span>Equipment status</span>' +
        '<select id="est">' +
          ['Idle', 'In use', 'Needs review', 'Missing']
            .map(function (status) {
              return '<option value="' + esc(status) + '"' +
                (item.st === status ? ' selected' : '') +
                '>' + esc(status) + '</option>';
            }).join('') +
        '</select>' +
      '</label>' +

    '</div>' +

    '<div class="msg err" id="em" role="alert"></div>' +

    '<button type="button" class="go" id="es">Save changes</button> ' +
    '<button type="button" id="ec">Cancel</button>' +

  '</div>';
}

function bindEditEquipmentForm() {
  var item = find(editingEquipmentId);

  if (!item) {
    editingEquipmentId = '';
    return;
  }

  bindRoomZoneSelect('#eroom', '#ez');

  $('#ec').onclick = function () {
    editingEquipmentId = '';
    route();
  };

  $('#es').onclick = function () {
    var error = editEquipment(
      item,
      $('#en').value,
      $('#ei').value,
      $('#eroom').value,
      $('#ez').value,
      $('#ed').value,
      $('#est').value
    );

    if (error) {
      $('#em').textContent = error;
      return;
    }

    editingEquipmentId = '';
    eqMsg = 'Equipment updated successfully.';
    route();
  };
}

function editEquipmentAssignment(item, roomId, zone, desk) {
  if (!item) {
    return 'Equipment record was not found.';
  }

  if (!roomId) {
    return 'Select an active laboratory room.';
  }

  if (!isValidAssignment(roomId, zone)) {
    return 'Choose a valid zone belonging to the selected room.';
  }

  var oldLocation = locTxt(item);

  item.roomId = roomId;
  item.zone = zone;
  item.desk = String(desk || '').trim();

  var newLocation = locTxt(item);

  HIST.unshift([
    esc(item.id),
    'Assignment changed',
    esc(oldLocation) + ' → ' + esc(newLocation),
    nowT()
  ]);

  saveState();

  return '';
}

/* ---------- Alerts and history ---------- */

function addAlert(item, title, description, status, cls, summary) {
  if (ALERTS.some(function (alert) {
    return alert.id === esc(item.id) && alert.t === title;
  })) {
    return;
  }

  ALERTS.unshift({
    id: esc(item.id),
    n: esc(item.n) + ' — ' + esc(item.id),
    t: title,
    d: description,
    s: status,
    h: nowT(),
    cls: cls,
    sum: summary || title
  });
}

function clearAlert(id, title) {
  ALERTS = ALERTS.filter(function (alert) {
    return !(alert.id === esc(id) && alert.t === title);
  });
}

/* ---------- Dashboard ---------- */

R.dashboard = function () {
  var tracked = EQ.filter(function (item) {
    return item.cur && item.st !== 'Missing';
  }).length;

  return head(
    'Dashboard',
    'Overview of equipment status across monitored laboratory areas'
  ) +

  '<div class="stats">' +
    '<div class="stat"><p>Total Equipment</p><strong>' +
      EQ.length +
      '</strong><small>Registered in inventory</small></div>' +

    '<div class="stat"><p>Currently Tracked</p><strong>' +
      tracked +
      '</strong><small>' +
      (EQ.length
        ? Math.round(tracked / EQ.length * 100) + '% of inventory accounted for'
        : 'No inventory data yet') +
      '</small></div>' +

    '<div class="stat"><p>Detected Right Now</p><strong>' +
      DET.length +
      '</strong><small>' +
      (DET.length
        ? (DEMO ? 'Sample detections for testing' : 'In view of the camera')
        : 'Waiting for camera feed') +
      '</small></div>' +

    '<div class="stat"><p>Active Alerts</p><strong>' +
      open_() +
      '</strong><small>' +
      (open_() ? open_() + ' unresolved' : 'No unresolved alerts') +
      '</small></div>' +
  '</div>' +

  '<div class="card"><h3>Active Alerts Summary</h3>' +

  (open_()
    ? '<table><tr><th>Equipment</th><th>Issue</th><th>Status</th><th>Raised</th></tr>' +
      ALERTS.map(function (alert) {
        return '<tr class="' + esc(alert.cls) + '">' +
          '<td>' + alert.n + '</td>' +
          '<td>' + esc(alert.sum) + '</td>' +
          '<td>' + pill(alert.s) + '</td>' +
          '<td class="m">' + esc(alert.h) + '</td>' +
          '</tr>';
      }).join('') +
      '</table>'
    : '<div class="empty">No alerts yet. Discrepancies will appear here once tracking starts.</div>') +

  '</div>' + NOTE;
};

/* ---------- Live tracking ---------- */

R.live = function () {
  var held = DET.filter(function (item) {
    return item.state === 'held';
  }).length;

  var on = DET.length > 0;
  var status = DEMO ? 'DEMO' : (on ? 'LIVE' : 'OFFLINE');
  var offline = !on || DEMO;

  return head(
    'Live Tracking',
    'Confirm what the camera currently detects and whether tracking is held or lost'
  ) +

  '<div class="live">' +

    '<div class="card" id="fc">' +
      '<h3>Camera Feed <span class="hb">' +
        '<span class="lv' + (offline ? ' off' : '') + '">● ' +
          status + '</span>' +
        '<button type="button" class="xb" id="xb"></button>' +
      '</span></h3>' +

      '<div class="feed"><div class="nofeed">' +
        (DEMO
          ? 'Sample detections — demo mode'
          : (on ? 'Receiving detections' : 'No camera feed connected')) +
        '<small>' +
          (DEMO
            ? 'These are test records, not real camera detections.'
            : (on
              ? 'Video preview goes here.'
              : 'Detections will appear here once tracking starts.')) +
        '</small>' +
      '</div></div>' +

      '<div class="fl"><span>Objects in frame: ' +
        DET.length + ' · ' + held + ' held, ' +
        (DET.length - held) + ' lost</span>' +
        '<span class="m">' +
          (FPS ? FPS.toFixed(1) : '—') + ' FPS</span>' +
      '</div>' +
    '</div>' +

    '<div class="card"><h3>Detected Items</h3>' +

      (on
        ? DET.map(function (item) {
            var registered = find(item.id);

            return '<div class="det">' +
              '<span class="m" style="font-size:14px;color:var(--tx)">' +
                esc(item.id) +
                (registered
                  ? ''
                  : ' <span class="pill p-rev">Not registered</span>') +
              '</span>' +
              (item.state === 'held'
                ? '<span class="pill p-use">Held · ' +
                  Math.round(item.conf * 100) + '%</span>'
                : '<span class="pill lost-t">Lost</span>') +
            '</div>';
          }).join('')
        : '<div class="empty">No items detected.</div>') +

    '</div>' +
  '</div>' +

  '<div class="card" style="margin-top:20px">' +
    '<h3>Detected but not registered <span class="m">' +
      UNREG.length + '</span></h3>' +

    (UNREG.length
      ? UNREG.map(function (item, index) {
          var selected = REG === item.id;
          var rooms = getActiveRooms();

          return '<div class="al">' +
            '<div><b class="m" style="font-size:14px;color:var(--tx)">' +
              esc(item.id) + '</b>' +
              '<small>Detected in ' +
                esc(item.zone || 'unknown zone') +
                ' · ' + Math.round(item.conf * 100) +
                '% confidence</small></div>' +
            '<button type="button" data-reg="' + index + '">Register</button>' +
            '<button type="button" data-ign="' + index + '">Ignore</button>' +
          '</div>' +

          (selected
            ? (rooms.length
              ? '<div class="addp">' +
                '<div class="g4">' +
                  '<label class="fld"><span>Equipment name</span>' +
                    '<input id="rn"></label>' +
                  '<label class="fld"><span>Equipment ID</span>' +
                    '<input id="ri" value="' + esc(item.id) +
                    '" readonly></label>' +
                  '<label class="fld"><span>Assigned room</span>' +
                    roomSelectMarkup('rr', rooms[0].id, false) +
                  '</label>' +
                  '<label class="fld"><span>Assigned zone</span>' +
                    zoneSelectMarkup('rz', rooms[0].id, '') +
                  '</label>' +
                  '<label class="fld"><span>Location detail (optional)</span>' +
                    '<input id="rd" placeholder="e.g. Desk 1"></label>' +
                '</div>' +
                '<div class="msg err" id="rm" role="alert"></div>' +
                '<button type="button" class="go" id="rs">Save to inventory</button> ' +
                '<button type="button" id="rc">Cancel</button>' +
                '</div>'
              : '<div class="addp"><p class="hint">Create an active room first before registering detected equipment.</p><a class="btn go" href="#rooms">Go to Rooms &amp; Cameras</a></div>')
            : '');
        }).join('')
      : '<div class="empty">Nothing waiting. Items the camera detects that are not in the inventory will appear here.</div>') +

  '</div>' +

  '<div class="btns">' +
    '<button type="button" id="td">Send test detection</button>' +
    '<span class="hint">Sends sample detections to try the flow. Your tracker calls ETS.receiveDetections(list) with the real ones.</span>' +
  '</div>';
};

/* ---------- Equipment page ---------- */

R.equipment = function () {
  var rows = EQ.filter(function (item) {
    var matchesSearch =
      !fq.q ||
      (item.n + ' ' + item.id).toLowerCase()
        .indexOf(fq.q.toLowerCase()) !== -1;

    var matchesStatus =
      fq.st === 'All' || item.st === fq.st;

    var matchesRoom =
      fq.room === 'All rooms' ||
      (fq.room === 'Unassigned'
        ? !getRoom(item.roomId)
        : item.roomId === fq.room);

    var matchesZone =
      fq.zone === 'All zones' ||
      (fq.zone === 'No zone assigned'
        ? !item.zone
        : item.zone === fq.zone);

    return matchesSearch &&
      matchesStatus &&
      matchesRoom &&
      matchesZone;
  });

  var rooms = getActiveRooms();

  var roomFilter = '<select id="roomFilter" aria-label="Filter by room">' +
    '<option value="All rooms">All rooms</option>' +
    '<option value="Unassigned"' +
      (fq.room === 'Unassigned' ? ' selected' : '') +
      '>Unassigned</option>' +
    rooms.map(function (room) {
      return '<option value="' + esc(room.id) + '"' +
        (fq.room === room.id ? ' selected' : '') +
        '>' + esc(room.number + ' — ' + room.name) +
        '</option>';
    }).join('') +
    '</select>';

  var zoneFilterOptions = ['All zones', 'No zone assigned'];

  if (fq.room !== 'All rooms' && fq.room !== 'Unassigned') {
    var selectedRoom = getRoom(fq.room);

    if (selectedRoom) {
      zoneFilterOptions = ['All zones', 'No zone assigned']
        .concat(selectedRoom.zones);
    }
  } else if (fq.room === 'All rooms') {
    var allZones = [];

    rooms.forEach(function (room) {
      room.zones.forEach(function (zone) {
        if (allZones.indexOf(zone) === -1) {
          allZones.push(zone);
        }
      });
    });

    zoneFilterOptions = ['All zones', 'No zone assigned']
      .concat(allZones);
  }

  if (zoneFilterOptions.indexOf(fq.zone) === -1) {
    fq.zone = 'All zones';
  }

  var editingItem = editingEquipmentId
    ? find(editingEquipmentId)
    : null;

  return head(
    'Equipment',
    'Search and filter registered equipment by room, zone, or status'
  ) +

  '<div class="card">' +

    '<div class="bar2">' +
      '<button type="button" class="go" id="addb">' +
        (addOpen ? 'Close form' : 'Add equipment') +
      '</button>' +
      '<button type="button" id="impb">Import CSV</button>' +
      '<input id="csv" type="file" accept=".csv,text/csv" hidden>' +
      '<span class="hint">CSV columns: Equipment, ID, Assigned room, Assigned zone, location detail</span>' +
    '</div>' +

    (addOpen ? renderEquipmentForm() : '') +

    (eqMsg
      ? '<div class="msg ok" style="padding:12px 20px 0;margin:0" role="status">' +
        esc(eqMsg) + '</div>'
      : '') +

    '<div class="bar">' +
      '<input id="q" type="search" placeholder="Search by ID or name…" aria-label="Search equipment" value="' +
        esc(fq.q) + '">' +

      '<select id="st" aria-label="Status">' +
        ['All', 'In use', 'Idle', 'Needs review', 'Missing']
          .map(function (status) {
            return '<option' +
              (status === fq.st ? ' selected' : '') +
              ' value="' + esc(status) + '">Status: ' +
              esc(status) + '</option>';
          }).join('') +
      '</select>' +

      roomFilter +

      '<select id="zoneFilter" aria-label="Filter by zone">' +
        zoneFilterOptions.map(function (zone) {
          return '<option' +
            (zone === fq.zone ? ' selected' : '') +
            ' value="' + esc(zone) + '">Zone: ' +
            esc(zone) + '</option>';
        }).join('') +
      '</select>' +
    '</div>' +

    (rows.length
      ? '<table><tr>' +
        '<th>Equipment</th><th>ID</th><th>Assigned room / zone</th><th>Last detected</th><th>Status</th><th>Action</th>' +
        '</tr>' +

        rows.map(function (item) {
          return '<tr class="' +
            (item.st === 'Missing'
              ? 'r'
              : item.st === 'Needs review' ? 'a' : '') +
            '">' +
            '<td>' + esc(item.n) + '</td>' +
            '<td class="m">' + esc(item.id) + '</td>' +
            '<td>' + esc(locTxt(item)) + '</td>' +
            '<td>' + esc(item.cur || '—') + '</td>' +
            '<td>' + pill(item.st) + '</td>' +
            '<td><button type="button" data-edit="' +
              esc(item.id) + '">Edit</button></td>' +
            '</tr>';
        }).join('') +

        '</table>'

      : '<div class="empty">' +
        (EQ.length
          ? 'No equipment matches these filters. Clear the search or choose All.'
          : 'No equipment registered yet. Create a room first, then use Add equipment or Import CSV.') +
        '</div>') +

    (editingItem ? renderEditEquipmentForm(editingItem) : '') +

  '</div>' + NOTE;
};

/* ---------- Locations page ---------- */

R.locations = function () {
  var rooms = getRooms();

  if (!rooms.length) {
    return head(
      'Locations',
      'Equipment count and location information for each laboratory room'
    ) +
    '<div class="card empty">No laboratory rooms have been configured yet. Create a room in Rooms &amp; Cameras first.</div>';
  }

  var html = head(
    'Locations',
    'Equipment counts and location information organized by laboratory room and zone'
  );

  rooms.forEach(function (room) {
    var roomEquipment = EQ.filter(function (item) {
      return item.roomId === room.id;
    });

    html += '<div class="card" style="margin-bottom:18px">' +
      '<div class="room-heading">' +
        '<div><span class="room-code">' + esc(room.number) + '</span>' +
        '<h3>' + esc(room.name) + '</h3>' +
        '<small>' + roomEquipment.length + ' registered equipment item(s)</small></div>' +
        '<span class="pill ' + (room.active ? 'p-ok' : 'p-idle') + '">' +
          (room.active ? 'Active room' : 'Inactive room') +
        '</span>' +
      '</div>';

    if (room.zones.length) {
      html += '<div class="zones">';

      room.zones.forEach(function (zone) {
        var assigned = roomEquipment.filter(function (item) {
          return item.zone === zone;
        });

        var detected = DET.filter(function (detection) {
          var item = find(detection.id);

          return item &&
            item.roomId === room.id &&
            detection.zone === zone;
        });

        html += '<div class="zone">' +
          '<b>' + esc(zone) + '</b>' +
          '<strong>' + assigned.length + '</strong>' +
          '<small>registered equipment</small>' +
          '<small>' + detected.length + ' currently detected</small>' +
        '</div>';
      });

      html += '</div>';
    }

    if (roomEquipment.length) {
      html += '<table><tr>' +
        '<th>Equipment</th><th>ID</th><th>Assigned zone</th><th>Current detection</th><th>Status</th>' +
        '</tr>';

      roomEquipment.forEach(function (item) {
        var current = item.cur || '—';
        var outside = item.cur &&
          item.zone &&
          item.cur !== item.zone;

        html += '<tr class="' + (outside ? 'r' : '') + '">' +
          '<td>' + esc(item.n) + '</td>' +
          '<td class="m">' + esc(item.id) + '</td>' +
          '<td>' + esc(getZoneName(item.zone)) + '</td>' +
          '<td>' + esc(current) + '</td>' +
          '<td>' +
            (outside
              ? '<span class="pill p-rev">Outside assigned zone</span>'
              : pill(item.st)) +
          '</td>' +
        '</tr>';
      });

      html += '</table>';
    } else {
      html += '<div class="empty">No equipment is assigned to this room yet.</div>';
    }

    html += '</div>';
  });

  var unassigned = EQ.filter(function (item) {
    return !getRoom(item.roomId);
  });

  if (unassigned.length) {
    html += '<div class="card">' +
      '<h3>Unassigned Equipment</h3>' +
      '<p class="hint">These records have no valid active room assignment. Assign them to a room through the Equipment page.</p>' +
      '<table><tr><th>Equipment</th><th>ID</th><th>Status</th></tr>' +
      unassigned.map(function (item) {
        return '<tr><td>' + esc(item.n) + '</td>' +
          '<td class="m">' + esc(item.id) + '</td>' +
          '<td>' + pill(item.st) + '</td></tr>';
      }).join('') +
      '</table></div>';
  }

  return html + NOTE;
};

/* ---------- Alerts page ---------- */

R.alerts = function () {
  return head(
    'Alerts',
    'Discrepancies to verify and resolve'
  ) +

  '<div class="card">' +

    (ALERTS.length
      ? ALERTS.map(function (alert, index) {
          return '<div class="al">' +
            '<div><b>' + esc(alert.id) + ' — ' + esc(alert.t) + '</b>' +
              '<small>' + esc(alert.d) +
                (alert.v ? ' · Verified' : '') +
              '</small></div>' +
            '<button data-v="' + index + '"' +
              (alert.v ? ' disabled' : '') + '>' +
              (alert.v ? 'Verified' : 'Verify') +
            '</button>' +
            '<button class="go" data-r="' + index + '">Resolve</button>' +
          '</div>';
        }).join('')

      : '<div class="empty">All alerts resolved. New discrepancies will appear here.</div>') +

  '</div>' + NOTE;
};

/* ---------- History page ---------- */

R.history = function () {
  return head(
    'History',
    'Trace when and where an item’s location or status changed'
  ) +

  '<div class="card">' +

    (HIST.length
      ? '<table><tr><th>Equipment</th><th>Change</th><th>Location / Status</th><th>Timestamp</th></tr>' +
        HIST.map(function (entry) {
          return '<tr>' +
            '<td class="m">' + entry[0] + '</td>' +
            '<td style="font-weight:500">' + entry[1] + '</td>' +
            '<td>' + entry[2] + '</td>' +
            '<td class="m">' + entry[3] + '</td>' +
          '</tr>';
        }).join('') +
        '</table>'

      : '<div class="empty">No history yet. Location and status changes will appear here.</div>') +

  '</div>' + NOTE;
};

/* ---------- Detection handling ---------- */

function receive(list, fps, isDemo) {
  list = (list || []).map(function (detection) {
    return {
      id: String(
        detection.id == null ? '' : detection.id
      ).trim(),
      conf: +detection.conf || 0,
      state: String(detection.state || 'held').toLowerCase() === 'lost'
        ? 'lost'
        : 'held',
      zone: String(detection.zone || ''),
      roomId: String(detection.roomId || ''),
      cameraId: String(detection.cameraId || '')
    };
  }).filter(function (detection) {
    return detection.id;
  });

  DEMO = !!isDemo;
  DET = list;

  if (fps) {
    FPS = +fps;
  } else if (DEMO) {
    FPS = 0;
  }

  var timestamp = Date.now();

  list.forEach(function (detection) {
    var item = find(detection.id);

    if (!item) {
      var unregistered = findUnregistered(detection.id);

      if (unregistered) {
        unregistered.conf = detection.conf;
        unregistered.zone = detection.zone;
        unregistered.roomId = detection.roomId;
      } else if (!IGN[detection.id.toLowerCase()]) {
        UNREG.push({
          id: detection.id,
          conf: detection.conf,
          zone: detection.zone,
          roomId: detection.roomId
        });
      }

      return;
    }

    item.seen = timestamp;

    if (detection.zone && item.cur !== detection.zone) {
      if (item.cur) {
        HIST.unshift([
          esc(item.id),
          'Location changed',
          esc(item.cur) + ' → ' + esc(detection.zone),
          nowT()
        ]);
      }

      item.cur = detection.zone;
    }

    var previousStatus = item.st;

    if (item.zone && item.cur && item.cur !== item.zone) {
      item.st = 'Needs review';

      addAlert(
        item,
        'Detected outside assigned zone',
        'Assigned to ' + esc(item.zone) +
          ' · currently detected in ' + esc(item.cur) +
          ' · ' + nowT(),
        'Needs review',
        'a',
        'Detected outside assigned zone'
      );

    } else {
      if (previousStatus === 'Needs review') {
        clearAlert(item.id, 'Detected outside assigned zone');
      }

      if (previousStatus === 'Missing') {
        clearAlert(item.id, 'Missing');
      }

      item.st = 'In use';
    }

    if (previousStatus !== item.st) {
      HIST.unshift([
        esc(item.id),
        'Status changed',
        esc(previousStatus) + ' → ' + esc(item.st),
        nowT()
      ]);
    }
  });

  saveState();
  softRefresh();
}

function checkMissing() {
  var timestamp = Date.now();
  var changed = false;

  EQ.forEach(function (item) {
    if (
      item.seen &&
      item.st !== 'Missing' &&
      timestamp - item.seen > MISSING_MS
    ) {
      var previousStatus = item.st;

      item.st = 'Missing';
      changed = true;

      addAlert(
        item,
        'Missing',
        'Not detected for over ' +
          Math.round(MISSING_MS / 60000) +
          ' min · Last seen ' +
          new Date(item.seen).toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit'
          }),
        'Missing',
        'r',
        'Not detected for over ' +
          Math.round(MISSING_MS / 60000) +
          ' min'
      );

      HIST.unshift([
        esc(item.id),
        'Status changed',
        esc(previousStatus) + ' → Missing',
        nowT()
      ]);
    }
  });

  if (changed) {
    saveState();
    softRefresh();
  }
}

function testDet() {
  var list = [];

  EQ.slice(0, 3).forEach(function (item, index) {
    var room = getRoom(item.roomId);

    var zone = item.zone;

    if (index === 1 && room && room.zones.length > 1) {
      var currentIndex = room.zones.indexOf(item.zone);
      zone = room.zones[(currentIndex + 1) % room.zones.length];
    }

    list.push({
      id: item.id,
      conf: 0.9 + Math.random() * 0.09,
      state: 'held',
      zone: zone,
      roomId: item.roomId
    });
  });

  var activeRooms = getActiveRooms();

  list.push({
    id: 'UNK-' + Math.floor(100 + Math.random() * 900),
    conf: 0.88,
    state: 'held',
    zone: activeRooms.length && activeRooms[0].zones.length
      ? activeRooms[0].zones[0]
      : '',
    roomId: activeRooms.length ? activeRooms[0].id : ''
  });

  receive(list, 0, true);
}

/* ---------- CSV handling ---------- */

function csvRows(text) {
  text = String(text || '').replace(/^\uFEFF/, '');

  var rows = [];
  var row = [];
  var cell = '';
  var quoted = false;

  for (var i = 0; i < text.length; i++) {
    var character = text[i];

    if (character === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (character === ',' && !quoted) {
      row.push(cell.trim());
      cell = '';
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && text[i + 1] === '\n') {
        i++;
      }

      row.push(cell.trim());

      if (row.some(function (value) {
        return value !== '';
      })) {
        rows.push(row);
      }

      row = [];
      cell = '';
    } else {
      cell += character;
    }
  }

  row.push(cell.trim());

  if (row.some(function (value) {
    return value !== '';
  })) {
    rows.push(row);
  }

  return rows;
}

function csvHeaderKey(value) {
  return String(value || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function csvFindColumn(headers, names) {
  for (var i = 0; i < names.length; i++) {
    var index = headers.indexOf(names[i]);

    if (index !== -1) {
      return index;
    }
  }

  return -1;
}

function csvFindRoom(rooms, value) {
  var target = String(value || '').trim().toLowerCase();

  if (!target) {
    return null;
  }

  return rooms.find(function (room) {
    var roomId = String(room.id || '').trim().toLowerCase();
    var roomNumber = String(room.number || '').trim().toLowerCase();
    var roomName = String(room.name || '').trim().toLowerCase();

    var combined = (
      String(room.number || '') + ' — ' +
      String(room.name || '')
    ).trim().toLowerCase();

    return target === roomId ||
      target === roomNumber ||
      target === roomName ||
      target === combined;
  }) || null;
}

function csvFindZone(room, value) {
  var target = String(value || '').trim().toLowerCase();

  if (!target) {
    return '';
  }

  if (!room || !Array.isArray(room.zones)) {
    return null;
  }

  var match = room.zones.find(function (zone) {
    return String(zone).trim().toLowerCase() === target;
  });

  return match === undefined ? null : match;
}

function importCsv(file) {
  if (!file) {
    return;
  }

  var reader = new FileReader();

  reader.onerror = function () {
    eqMsg = 'The CSV file could not be read. Please try again.';
    route();
  };

  reader.onload = function () {
    var rows = csvRows(reader.result);

    var imported = 0;
    var skipped = 0;

    if (!rows.length) {
      eqMsg = 'The CSV file is empty or contains no readable rows.';
      route();
      return;
    }

    var headers = rows[0].map(csvHeaderKey);

    var nameColumn = csvFindColumn(headers, [
      'name',
      'equipment',
      'equipmentname',
      'item',
      'itemname'
    ]);

    var idColumn = csvFindColumn(headers, [
      'id',
      'equipmentid',
      'itemid',
      'assetid'
    ]);

    var roomColumn = csvFindColumn(headers, [
      'room',
      'assignedroom',
      'roomnumber',
      'roomcode',
      'roomid',
      'laboratoryroom',
      'labroom'
    ]);

    var zoneColumn = csvFindColumn(headers, [
      'zone',
      'assignedzone',
      'locationzone'
    ]);

    var deskColumn = csvFindColumn(headers, [
      'locationdetail',
      'location',
      'desk',
      'deskdetail',
      'position'
    ]);

    var hasHeader = nameColumn !== -1 && idColumn !== -1;

    if (hasHeader) {
      rows.shift();
    } else {
      nameColumn = 0;
      idColumn = 1;
      roomColumn = 2;
      zoneColumn = 3;
      deskColumn = 4;
    }

    if (roomColumn === -1) {
      eqMsg = 'The CSV must contain an Assigned room or Room column.';
      route();
      return;
    }

    var rooms = getActiveRooms();

    if (!rooms.length) {
      eqMsg = 'No active rooms are available. Create a room before importing equipment.';
      route();
      return;
    }

    rows.forEach(function (row) {
      var name = row[nameColumn] || '';
      var id = row[idColumn] || '';
      var roomText = row[roomColumn] || '';
      var zoneText = zoneColumn !== -1
        ? String(row[zoneColumn] || '').trim()
        : '';
      var desk = deskColumn !== -1
        ? row[deskColumn] || ''
        : '';

      name = String(name).trim();
      id = String(id).trim();
      roomText = String(roomText).trim();
      desk = String(desk).trim();

      if (!name && !id && !roomText && !zoneText && !desk) {
        return;
      }

      if (!name || !id) {
        skipped++;
        return;
      }

      var room = csvFindRoom(rooms, roomText);

      if (!room) {
        skipped++;
        return;
      }

      var zone = '';

      if (zoneText) {
        zone = csvFindZone(room, zoneText);

        if (zone === null) {
          skipped++;
          return;
        }
      }

      var error = addEq(
        name,
        id,
        room.id,
        zone,
        desk
      );

      if (error) {
        skipped++;
      } else {
        imported++;
      }
    });

    eqMsg = 'Imported ' + imported + ' item(s)' +
      (skipped
        ? '; skipped ' + skipped + ' invalid row(s).'
        : '.');

    route();
  };

  reader.readAsText(file);
}

/* ---------- Public engine interface ---------- */

window.ETS = {
  receiveDetections: function (list, fps) {
    return receive(list, fps, false);
  },

  addEquipment: function (item) {
    return addEq(
      item.name,
      item.id,
      item.roomId,
      item.zone || '',
      item.desk || ''
    );
  },

  getEquipment: function () {
    return EQ.map(function (item) {
      return {
        n: item.n,
        name: item.n,
        id: item.id,
        roomId: item.roomId,
        zone: item.zone,
        desk: item.desk,
        st: item.st,
        status: item.st,
        cur: item.cur,
        seen: item.seen
      };
    });
  }
};

/* ---------- About page ---------- */

R.about = function () {
  return head(
    'About the Equipment Tracking System',
    'What the system does and how it works'
  ) +

  '<div class="pg">' +
    '<p>The Equipment Tracking System helps laboratory staff keep an accurate, up-to-date record of computer laboratory equipment. It uses an enhanced StrongSORT multi-object tracker on camera feeds to follow equipment, so staff no longer have to reconcile logbooks, spreadsheets, and inventory software by hand.</p>' +

    '<p>Project: An Enhanced StrongSORT for Equipment Tracking and Inventory Management.</p>' +

    '<h2>What does the system do?</h2>' +
    '<p>It detects and tracks equipment in view of the laboratory camera, records where each item is and what its status is, and raises an alert when something does not match the record.</p>' +

    '<h2>How it works</h2>' +
    '<div class="steps">' +
      '<div class="step"><div class="num">1</div><b>Camera feed</b><span>A laboratory camera streams video of the equipment area.</span></div>' +
      '<div class="step"><div class="num">2</div><b>Detection and tracking</b><span>The enhanced StrongSORT model identifies each item and keeps its identity from frame to frame.</span></div>' +
      '<div class="step"><div class="num">3</div><b>Zone-based events</b><span>Each item is compared with its assigned room and zone.</span></div>' +
      '<div class="step"><div class="num">4</div><b>Dashboard and alerts</b><span>Staff review counts, locations, alerts, and history.</span></div>' +
    '</div>' +

    '<h2>The screens</h2>' +
    '<p><b>Dashboard</b> shows totals and active alerts. <b>Live Tracking</b> shows what the camera currently detects. <b>Equipment</b> manages the inventory. <b>Locations</b> organizes equipment by room and zone. <b>Rooms &amp; Cameras</b> manages laboratory rooms and their cameras. <b>Alerts</b> lists discrepancies. <b>History</b> traces changes.</p>' +

    '<div class="btns"><a class="btn" href="#dashboard">Go to Dashboard</a></div>' +
  '</div>';
};

/* ---------- Profile, password and sign-in ---------- */

R.profile = function () {
  return head('My Profile', 'Your account details') +

    '<div class="card pg">' +
      '<div class="ph"><div class="av">RC</div><div>' +
        '<b style="font-size:18px">R. Custodio</b>' +
        '<div class="sub">Lab Technician</div></div></div>' +
      '<div class="prow"><span>Full name</span><b>R. Custodio</b></div>' +
      '<div class="prow"><span>Role</span><b>Lab Technician</b></div>' +
      '<div class="prow"><span>Assigned area</span><b>Computer Laboratory</b></div>' +
      '<div class="prow"><span>Password</span><b>••••••••</b></div>' +
    '</div>' +

    '<div class="btns"><a class="btn" href="#password">Change password</a><button type="button" id="plo">Log out</button></div>';
};

R.password = function () {
  return head('Change Password', 'Update the password for your account') +

    '<div class="card pg" style="padding:22px 20px">' +
      '<label class="fld"><span>Current password</span><input id="pc" type="password" autocomplete="current-password"></label>' +
      '<label class="fld"><span>New password</span><input id="pn" type="password" autocomplete="new-password"></label>' +
      '<label class="fld"><span>Confirm new password</span><input id="pk" type="password" autocomplete="new-password"></label>' +
      '<div class="msg" id="pm" role="status" aria-live="polite"></div>' +
      '<div class="btns" style="margin-top:0">' +
        '<button type="button" class="go" id="pw">Update password</button>' +
        '<a class="btn" style="background:transparent;color:var(--tx2);border-color:var(--line)" href="#profile">Cancel</a>' +
      '</div>' +
      '<p class="hint">Prototype only: password changes are not saved to an authentication server.</p>' +
    '</div>';
};

R.signin = function () {
  return '<div class="card sign" style="padding:26px 22px">' +
    '<h1 style="font-size:22px;margin-bottom:4px">Log in</h1>' +
    '<div class="sub" style="margin-bottom:18px;font-size:14px">You have been logged out. Enter your details to continue.</div>' +
    '<label class="fld"><span>Username</span><input id="su" type="text" autocomplete="username"></label>' +
    '<label class="fld"><span>Password</span><input id="sp" type="password" autocomplete="current-password"></label>' +
    '<div class="msg err" id="sm" role="alert"></div>' +
    '<button type="button" class="go" id="sb" style="width:100%">Log in</button>' +
    '<p class="hint">Prototype only: this screen does not verify credentials against a server.</p>' +
  '</div>';
};

/* ---------- Menu and logout ---------- */

function closeMenu() {
  var menu = $('#menu');
  var button = $('#ub');

  if (menu) menu.classList.remove('open');
  if (button) button.setAttribute('aria-expanded', 'false');
}

function nav_(hash) {
  if (location.hash === '#' + hash) {
    go();
  } else {
    location.hash = '#' + hash;
  }
}

function logout() {
  signedIn = false;
  closeMenu();
  nav_('signin');
}

$('#ub').onclick = function (event) {
  event.stopPropagation();

  var open = $('#menu').classList.toggle('open');
  this.setAttribute('aria-expanded', open);
};

document.addEventListener('click', function (event) {
  if (!event.target.closest('.um')) {
    closeMenu();
  }
});

$('#menu').onclick = function (event) {
  if (event.target.closest('a,button')) {
    closeMenu();
  }
};

$('#lo').onclick = logout;

addEventListener('keydown', function (event) {
  if (event.key === 'Escape') {
    closeMenu();
  }
});

/* ---------- Binding ---------- */

function bind(h) {
  document.body.style.overflow = '';
  big = false;

  if (h === 'live') {
    paintX();

    $('#xb').onclick = function () {
      big = !big;
      paintX();
    };

    $('#td').onclick = testDet;

    document.querySelectorAll('[data-reg]').forEach(function (button) {
      button.onclick = function () {
        var item = UNREG[Number(button.dataset.reg)];
        if (!item) return;

        REG = item.id;
        route();
      };
    });

    document.querySelectorAll('[data-ign]').forEach(function (button) {
      button.onclick = function () {
        var item = UNREG.splice(Number(button.dataset.ign), 1)[0];

        if (!item) return;

        IGN[item.id.toLowerCase()] = 1;
        route();
      };
    });

    if (REG) {
      bindRoomZoneSelect('#rr', '#rz');

      $('#rc').onclick = function () {
        REG = null;
        route();
      };

      $('#rs').onclick = function () {
        var item = findUnregistered(REG);

        var error = addEq(
          $('#rn').value,
          REG,
          $('#rr').value,
          $('#rz').value,
          $('#rd').value,
          'In use',
          item ? item.zone : ''
        );

        if (error) {
          $('#rm').textContent = error;
          return;
        }

        UNREG = UNREG.filter(function (entry) {
          return entry.id !== REG;
        });

        REG = null;
        route();
      };
    }
  }

  if (h === 'equipment') {
    var search = $('#q');

    search.oninput = function () {
      fq.q = search.value;

      var position = search.selectionStart;

      route();

      var nextSearch = $('#q');
      nextSearch.focus();
      nextSearch.setSelectionRange(position, position);
    };

    $('#st').onchange = function (event) {
      fq.st = event.target.value;
      route();
    };

    $('#roomFilter').onchange = function (event) {
      fq.room = event.target.value;
      fq.zone = 'All zones';
      route();
    };

    $('#zoneFilter').onchange = function (event) {
      fq.zone = event.target.value;
      route();
    };

    $('#addb').onclick = function () {
      addOpen = !addOpen;

      if (addOpen) {
        editingEquipmentId = '';
      }

      eqMsg = '';
      route();

      if (addOpen && $('#an')) {
        $('#an').focus();
      }
    };

    $('#impb').onclick = function () {
      $('#csv').click();
    };

    $('#csv').onchange = function () {
      var file = this.files[0];
      if (!file) return;

      importCsv(file);
      this.value = '';
    };

    document.querySelectorAll('[data-edit]').forEach(function (button) {
      button.onclick = function () {
        editingEquipmentId = button.dataset.edit;
        addOpen = false;
        eqMsg = '';
        route();

        var editName = $('#en');

        if (editName) {
          editName.focus();
        }
      };
    });

    if (addOpen) {
      bindRoomZoneSelect('#aroom', '#az');

      $('#ac').onclick = function () {
        addOpen = false;
        route();
      };

      $('#as').onclick = function () {
        var error = addEq(
          $('#an').value,
          $('#ai').value,
          $('#aroom').value,
          $('#az').value,
          $('#ad').value
        );

        if (error) {
          $('#am').textContent = error;
          return;
        }

        addOpen = false;
        eqMsg = 'Equipment registered successfully.';
        route();
      };
    }

    if (editingEquipmentId) {
      bindEditEquipmentForm();
    }
  }

  if (h === 'alerts') {
    document.querySelectorAll('[data-v]').forEach(function (button) {
      button.onclick = function () {
        var alert = ALERTS[Number(button.dataset.v)];

        if (!alert) return;

        alert.v = 1;
        route();
      };
    });

    document.querySelectorAll('[data-r]').forEach(function (button) {
      button.onclick = function () {
        var alert = ALERTS.splice(Number(button.dataset.r), 1)[0];

        if (!alert) return;

        HIST.unshift([
          alert.id,
          'Alert resolved',
          alert.t,
          tm()
        ]);

        route();
      };
    });
  }

  if (h === 'profile') {
    $('#plo').onclick = logout;
  }

  if (h === 'password') {
    $('#pw').onclick = function () {
      var current = $('#pc').value;
      var next = $('#pn').value;
      var confirm = $('#pk').value;
      var message = $('#pm');

      message.className = 'msg err';

      if (!current) {
        message.textContent = 'Enter your current password.';
        return;
      }

      if (next.length < 8) {
        message.textContent =
          'The new password must be at least 8 characters.';
        return;
      }

      if (next !== confirm) {
        message.textContent =
          'The new password and confirmation do not match.';
        return;
      }

      if (next === current) {
        message.textContent =
          'The new password must be different from the current one.';
        return;
      }

      message.className = 'msg ok';
      message.textContent =
        'Validation passed. This prototype does not save passwords.';

      $('#pc').value = '';
      $('#pn').value = '';
      $('#pk').value = '';
    };
  }

  if (h === 'signin') {
    var login = function () {
      var message = $('#sm');

      if (!$('#su').value.trim() || !$('#sp').value) {
        message.textContent = 'Enter your username and password.';
        return;
      }

      signedIn = true;
      nav_('dashboard');
    };

    $('#sb').onclick = login;

    ['#su', '#sp'].forEach(function (selector) {
      $(selector).onkeydown = function (event) {
        if (event.key === 'Enter') login();
      };
    });

    $('#su').focus();
  }
}

/* ---------- Routing ---------- */

function renderNav(current) {
  $('#nav').innerHTML = VIEWS.map(function (view) {
    return '<a href="#' + view[0] + '" class="' +
      (view[0] === current ? 'on' : '') +
      '"' +
      (view[0] === current ? ' aria-current="page"' : '') +
      '><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      (ICON[view[0]] || '') +
      '</svg>' +
      view[1] +
      (view[0] === 'alerts' && open_()
        ? '<span class="badge">' + open_() + '</span>'
        : '') +
      '</a>';
  }).join('') +

  '<div class="foot">Enhanced StrongSORT Engine<br>Model v1.2 · No camera connected</div>';
}

function route() {
  var page = (location.hash || '').slice(1);

  if (!R[page]) {
    page = 'dashboard';
  }

  if (!signedIn) {
    page = 'signin';
  } else if (page === 'signin') {
    page = 'dashboard';
  }

  document.body.classList.toggle('out', !signedIn);

  renderNav(page);

  $('#view').innerHTML = R[page]();

  bind(page);
}

function go() {
  var view = $('#view');

  view.classList.remove('anim');
  void view.offsetWidth;
  view.classList.add('anim');

  route();

  setTimeout(function () {
    view.classList.remove('anim');
  }, 700);
}

function softRefresh() {
  clearTimeout(rt);

  rt = setTimeout(function () {
    var active = document.activeElement;

    if (
      active &&
      /INPUT|SELECT|TEXTAREA/.test(active.tagName) &&
      $('#view').contains(active)
    ) {
      return;
    }

    var wasBig = big;

    route();

    if (wasBig && $('#fc')) {
      big = true;
      paintX();
    }
  }, 250);
}

/* ---------- Camera feed expand/collapse ---------- */

function paintX() {
  var card = $('#fc');
  var button = $('#xb');

  if (!card || !button) return;

  card.classList.toggle('big', big);

  document.body.style.overflow = big ? 'hidden' : '';

  button.setAttribute('aria-pressed', big);
  button.setAttribute(
    'aria-label',
    big ? 'Collapse camera feed' : 'Expand camera feed'
  );

  button.innerHTML = big
    ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>Collapse'
    : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>Expand';
}

/* ---------- Clock ---------- */

function clock() {
  var date = new Date();

  var weekday = date.toLocaleDateString('en-US', {
    weekday: 'short'
  });

  var month = date.toLocaleDateString('en-US', {
    month: 'short'
  });

  $('#clk').textContent =
    weekday + ', ' + month + ' ' + date.getDate() +
    ' — ' +
    date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit'
    });
}

setInterval(clock, 1000);

/* ---------- Theme ---------- */

function sysDark() {
  return matchMedia('(prefers-color-scheme: dark)').matches;
}

function curTheme() {
  var theme = document.documentElement.getAttribute('data-theme');
  return theme || (sysDark() ? 'dark' : 'light');
}

function paintTg() {
  var dark = curTheme() === 'dark';

  $('#tg').setAttribute(
    'aria-label',
    dark ? 'Switch to light mode' : 'Switch to dark mode'
  );

  $('#tg').innerHTML = dark
    ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>Light mode'
    : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>Dark mode';
}

function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);

  try {
    localStorage.setItem('ets-theme', theme);
  } catch (error) {
    // Theme preference is optional.
  }

  paintTg();
}

(function () {
  var theme = null;

  try {
    theme = localStorage.getItem('ets-theme');
  } catch (error) {
    theme = null;
  }

  if (theme === 'light' || theme === 'dark') {
    document.documentElement.setAttribute('data-theme', theme);
  }
})();

$('#tg').onclick = function () {
  setTheme(curTheme() === 'dark' ? 'light' : 'dark');
};

paintTg();

/* ---------- Navigation collapse ---------- */

var navOpen = !matchMedia('(max-width:900px)').matches;

function paintNav() {
  $('#nav').classList.toggle('hid', !navOpen);

  var menuButton = $('#mt');

  menuButton.setAttribute('aria-expanded', navOpen);
  menuButton.setAttribute(
    'aria-label',
    navOpen ? 'Hide menu' : 'Show menu'
  );
}

$('#mt').onclick = function () {
  navOpen = !navOpen;
  paintNav();
};

addEventListener('keydown', function (event) {
  if (event.key === 'Escape' && big) {
    big = false;
    paintX();
  }
});

addEventListener('hashchange', function () {
  if (matchMedia('(max-width:900px)').matches) {
    navOpen = false;
    paintNav();
  }
});

addEventListener('hashchange', go);

/* ---------- Initialization ---------- */

loadEquipment();

clock();
go();
paintNav();

setInterval(checkMissing, 5000);