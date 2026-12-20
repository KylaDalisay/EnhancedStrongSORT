
/* =========================================
   EnhancedStrongSORT
   Phase 2.3 — Room and Equipment Integration
   Frontend prototype only
   ========================================= */

(function () {
  'use strict';

  var STORAGE_KEY = 'enhanced-strongsort-rooms-v1';

  var rooms = [];
  var editingRoomId = null;
  var addingCameraTo = null;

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

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms));
    } catch (error) {
      console.warn('Room data could not be saved in this browser.', error);
    }
  }

  function load() {
    try {
      var stored = localStorage.getItem(STORAGE_KEY);
      var parsed = stored ? JSON.parse(stored) : [];

      if (Array.isArray(parsed)) {
        rooms = parsed.map(function (room) {
          return {
            id: String(room.id || makeId('ROOM')),
            number: String(room.number || ''),
            name: String(room.name || ''),
            zones: Array.isArray(room.zones)
              ? room.zones.map(String)
              : [],
            active: room.active !== false,
            cameras: Array.isArray(room.cameras)
              ? room.cameras
              : []
          };
        });
      }
    } catch (error) {
      rooms = [];
      console.warn('Saved room data could not be loaded.', error);
    }
  }

  function roomById(id) {
    return rooms.find(function (room) {
      return room.id === String(id);
    }) || null;
  }

  function cameraStatus(camera) {
    if (!camera.source || !camera.source.trim()) {
      return 'Not configured';
    }

    // A configured source is not proof that the camera is reachable.
    return 'Offline';
  }

  function statusClass(status) {
    if (status === 'Offline') return 'p-mis';
    if (status === 'Not configured') return 'p-rev';
    return 'p-idle';
  }

  /*
   * Public interface used by app.js.
   * Returns copies so other modules cannot accidentally
   * modify the room records without using this module.
   */
  window.ETSRooms = {
    getRooms: function () {
      return rooms.map(function (room) {
        return {
          id: room.id,
          number: room.number,
          name: room.name,
          zones: room.zones.slice(),
          active: room.active,
          cameras: room.cameras.map(function (camera) {
            return {
              id: camera.id,
              name: camera.name,
              source: camera.source || '',
              active: camera.active !== false
            };
          })
        };
      });
    },

    getActiveRooms: function () {
      return rooms.filter(function (room) {
        return room.active;
      }).map(function (room) {
        return {
          id: room.id,
          number: room.number,
          name: room.name,
          zones: room.zones.slice(),
          active: true
        };
      });
    },

    getRoomById: function (id) {
      var room = roomById(id);
      if (!room) return null;

      return {
        id: room.id,
        number: room.number,
        name: room.name,
        zones: room.zones.slice(),
        active: room.active
      };
    },

    isValidAssignment: function (roomId, zone) {
      var room = roomById(roomId);

      if (!room || !room.active) return false;

      if (!zone) return true;

      return room.zones.indexOf(String(zone)) !== -1;
    }
  };

  function getEquipmentForRoom(roomId) {
    if (!window.ETS ||
        typeof window.ETS.getEquipment !== 'function') {
      return [];
    }

    return window.ETS.getEquipment().filter(function (item) {
      return item.roomId === roomId;
    });
  }

  function getEquipmentForZone(roomId, zone) {
    return getEquipmentForRoom(roomId).filter(function (item) {
      return item.zone === zone;
    });
  }

  function renderRoomForm(room) {
    var editing = !!room;

    return '<div class="addp room-form">' +
      '<h3>' + (editing ? 'Edit room' : 'Add a room') + '</h3>' +
      '<div class="g4">' +
        '<label class="fld"><span>Room number / code</span>' +
          '<input id="roomNumber" maxlength="40" value="' +
          esc(editing ? room.number : '') +
          '" placeholder="e.g. 204 or LAB-01"></label>' +
        '<label class="fld"><span>Room name</span>' +
          '<input id="roomName" maxlength="80" value="' +
          esc(editing ? room.name : '') +
          '" placeholder="e.g. Computer Laboratory 1"></label>' +
        '<label class="fld" style="grid-column:span 2">' +
          '<span>Zones in this room (comma-separated)</span>' +
          '<input id="roomZones" value="' +
          esc(editing ? room.zones.join(', ') : '') +
          '" placeholder="e.g. Front Desk, Row 1, Row 2"></label>' +
      '</div>' +
      '<div class="msg err" id="roomFormMessage" role="alert"></div>' +
      '<div class="btns">' +
        '<button type="button" class="go" id="saveRoom">' +
          (editing ? 'Save changes' : 'Add room') +
        '</button>' +
        '<button type="button" id="cancelRoom">Cancel</button>' +
      '</div>' +
    '</div>';
  }

  function renderCameraForm(room) {
    return '<div class="addp camera-form">' +
      '<h3>Add camera to ' + esc(room.number) + '</h3>' +
      '<div class="g4">' +
        '<label class="fld"><span>Camera name / ID</span>' +
          '<input id="cameraName" maxlength="80" placeholder="e.g. CAM-01"></label>' +
        '<label class="fld"><span>Camera source (optional)</span>' +
          '<input id="cameraSource" maxlength="500" placeholder="RTSP URL or source address"></label>' +
      '</div>' +
      '<p class="hint">Do not enter camera credentials into this prototype. Secure camera configuration will be handled by the camera integration.</p>' +
      '<div class="msg err" id="cameraFormMessage" role="alert"></div>' +
      '<div class="btns">' +
        '<button type="button" class="go" id="saveCamera">Add camera</button>' +
        '<button type="button" id="cancelCamera">Cancel</button>' +
      '</div>' +
    '</div>';
  }

  function renderCamera(camera, room) {
    var status = cameraStatus(camera);

    return '<div class="room-camera">' +
      '<div class="room-camera-main">' +
        '<div><b>' + esc(camera.name) + '</b>' +
        '<small>Camera ID: ' + esc(camera.id) + '</small></div>' +
        '<span class="pill ' + statusClass(status) + '">' +
          esc(status) + '</span>' +
      '</div>' +
      '<div class="room-camera-meta">' +
        '<span>Room: ' + esc(room.number) + '</span>' +
        '<span>Source: ' +
          (camera.source ? 'Configured (not verified)' : 'Not configured') +
        '</span>' +
      '</div>' +
      '<div class="btns">' +
        '<button type="button" data-edit-camera="' + esc(camera.id) +
          '" data-room-id="' + esc(room.id) + '">Edit</button>' +
        '<button type="button" data-deactivate-camera="' + esc(camera.id) +
          '" data-room-id="' + esc(room.id) + '">Deactivate</button>' +
      '</div>' +
    '</div>';
  }

  function renderRoom(room) {
    var cameras = room.cameras || [];

    var activeCameras = cameras.filter(function (camera) {
      return camera.active !== false;
    });

    var equipment = getEquipmentForRoom(room.id);

    return '<section class="card room-card">' +
      '<div class="room-heading">' +
        '<div><span class="room-code">' + esc(room.number) + '</span>' +
        '<h3>' + esc(room.name || 'Unnamed room') + '</h3>' +
        '<small>' + (room.active ? 'Active room' : 'Deactivated room') +
          ' · ' + activeCameras.length + ' active camera(s)' +
          ' · ' + equipment.length + ' equipment item(s)</small></div>' +
        '<span class="pill ' + (room.active ? 'p-ok' : 'p-idle') + '">' +
          (room.active ? 'Active' : 'Inactive') + '</span>' +
      '</div>' +

      '<div class="room-zones">' +
        '<b>Room zones</b>' +
        (room.zones.length
          ? room.zones.map(function (zone) {
              var count = getEquipmentForZone(room.id, zone).length;

              return '<span class="zone-tag">' + esc(zone) +
                ' <span class="m">(' + count + ')</span></span>';
            }).join('')
          : '<span class="hint">No zones configured</span>') +
      '</div>' +

      '<div class="room-camera-heading">' +
        '<h3>Cameras (' + activeCameras.length + ' active)</h3>' +
        '<button type="button" class="go" data-add-camera="' +
          esc(room.id) + '"' + (room.active ? '' : ' disabled') +
          '>Add camera</button>' +
      '</div>' +

      (activeCameras.length
        ? activeCameras.map(function (camera) {
            return renderCamera(camera, room);
          }).join('')
        : '<div class="empty">No active cameras have been added to this room.</div>') +

      '<div class="btns room-actions">' +
        '<button type="button" data-edit-room="' + esc(room.id) +
          '">Edit room</button>' +
        '<button type="button" data-deactivate-room="' + esc(room.id) +
          '">' + (room.active ? 'Deactivate room' : 'Reactivate room') +
        '</button>' +
      '</div>' +

      (editingRoomId === room.id ? renderRoomForm(room) : '') +
      (addingCameraTo === room.id ? renderCameraForm(room) : '') +
    '</section>';
  }

  function renderPage() {
    var activeRooms = rooms.filter(function (room) {
      return room.active;
    });

    var activeCameraCount = activeRooms.reduce(function (total, room) {
      return total + room.cameras.filter(function (camera) {
        return camera.active !== false;
      }).length;
    }, 0);

    var totalEquipment = window.ETS &&
      typeof window.ETS.getEquipment === 'function'
      ? window.ETS.getEquipment().length
      : 0;

    return '<div class="top"><div>' +
      '<h1>Rooms &amp; Cameras</h1>' +
      '<div class="sub">Manage laboratory rooms, their zones, and assigned cameras.</div>' +
    '</div></div>' +

    '<div class="stats">' +
      '<div class="stat"><p>Active Rooms</p><strong>' +
        activeRooms.length + '</strong><small>Configured laboratory rooms</small></div>' +
      '<div class="stat"><p>Active Cameras</p><strong>' +
        activeCameraCount + '</strong><small>Assigned to active rooms</small></div>' +
      '<div class="stat"><p>Registered Equipment</p><strong>' +
        totalEquipment + '</strong><small>Across configured rooms</small></div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="bar2">' +
        '<button type="button" class="go" id="addRoomButton">Add room</button>' +
        '<span class="hint">Room and camera settings are saved in this browser only.</span>' +
      '</div>' +
      (editingRoomId === 'new' ? renderRoomForm(null) : '') +
    '</div>' +

    '<div class="room-list">' +
      (rooms.length
        ? rooms.map(renderRoom).join('')
        : '<div class="card empty">No rooms have been configured yet. Select Add room to create your first laboratory room.</div>') +
    '</div>' +

    '<div class="card prototype-note">' +
      '<b>Prototype connection notice</b>' +
      '<p>Camera status is currently Not configured or Offline. A camera will only be shown as connected after a real connection check is implemented. This page does not start camera streams or perform equipment tracking.</p>' +
    '</div>';
  }

  function bindRoomPage() {
    var addButton = document.getElementById('addRoomButton');

    if (addButton) {
      addButton.onclick = function () {
        editingRoomId = 'new';
        addingCameraTo = null;
        window.route();
      };
    }

    var saveRoomButton = document.getElementById('saveRoom');

    if (saveRoomButton) {
      saveRoomButton.onclick = function () {
        var number = document.getElementById('roomNumber').value.trim();
        var name = document.getElementById('roomName').value.trim();

        var zones = document.getElementById('roomZones').value
          .split(',')
          .map(function (zone) {
            return zone.trim();
          })
          .filter(Boolean);

        var message = document.getElementById('roomFormMessage');

        if (!number || !name) {
          message.textContent =
            'Enter both a room number/code and a room name.';
          return;
        }

        if (!zones.length) {
          message.textContent = 'Enter at least one zone for this room.';
          return;
        }

        zones = Array.from(new Set(zones));

        var duplicate = rooms.some(function (room) {
          return room.number.toLowerCase() === number.toLowerCase() &&
            room.id !== editingRoomId;
        });

        if (duplicate) {
          message.textContent =
            'That room number/code is already in use.';
          return;
        }

        if (editingRoomId === 'new') {
          rooms.push({
            id: makeId('ROOM'),
            number: number,
            name: name,
            zones: zones,
            active: true,
            cameras: []
          });
        } else {
          var room = roomById(editingRoomId);
          if (!room) return;

          var removedZones = room.zones.filter(function (oldZone) {
            return zones.indexOf(oldZone) === -1;
          });

          var assignedEquipment = removedZones.filter(function (zone) {
            return getEquipmentForZone(room.id, zone).length > 0;
          });

          if (assignedEquipment.length) {
            message.textContent =
              'Cannot remove these zones because equipment is assigned to them: ' +
              assignedEquipment.join(', ') +
              '. Reassign the equipment first.';
            return;
          }

          room.number = number;
          room.name = name;
          room.zones = zones;
        }

        editingRoomId = null;
        save();
        window.route();
      };
    }

    var cancelRoomButton = document.getElementById('cancelRoom');

    if (cancelRoomButton) {
      cancelRoomButton.onclick = function () {
        editingRoomId = null;
        window.route();
      };
    }

    document.querySelectorAll('[data-edit-room]').forEach(function (button) {
      button.onclick = function () {
        editingRoomId = button.getAttribute('data-edit-room');
        addingCameraTo = null;
        window.route();
      };
    });

    document.querySelectorAll('[data-deactivate-room]').forEach(function (button) {
      button.onclick = function () {
        var room = roomById(button.getAttribute('data-deactivate-room'));
        if (!room) return;

        room.active = !room.active;
        save();
        window.route();
      };
    });

    document.querySelectorAll('[data-add-camera]').forEach(function (button) {
      button.onclick = function () {
        addingCameraTo = button.getAttribute('data-add-camera');
        editingRoomId = null;
        window.route();
      };
    });

    var saveCameraButton = document.getElementById('saveCamera');

    if (saveCameraButton) {
      saveCameraButton.onclick = function () {
        var room = roomById(addingCameraTo);
        if (!room || !room.active) return;

        var name = document.getElementById('cameraName').value.trim();
        var source = document.getElementById('cameraSource').value.trim();
        var message = document.getElementById('cameraFormMessage');

        if (!name) {
          message.textContent = 'Enter a camera name or ID.';
          return;
        }

        var duplicate = rooms.some(function (item) {
          return item.cameras.some(function (camera) {
            return camera.id.toLowerCase() === name.toLowerCase() &&
              camera.active !== false;
          });
        });

        if (duplicate) {
          message.textContent =
            'An active camera with that ID already exists.';
          return;
        }

        room.cameras.push({
          id: name,
          name: name,
          source: source,
          active: true
        });

        addingCameraTo = null;
        save();
        window.route();
      };
    }

    var cancelCameraButton = document.getElementById('cancelCamera');

    if (cancelCameraButton) {
      cancelCameraButton.onclick = function () {
        addingCameraTo = null;
        window.route();
      };
    }

    document.querySelectorAll('[data-edit-camera]').forEach(function (button) {
      button.onclick = function () {
        var room = roomById(button.getAttribute('data-room-id'));
        if (!room) return;

        var cameraId = button.getAttribute('data-edit-camera');

        var camera = room.cameras.find(function (item) {
          return item.id === cameraId;
        });

        if (!camera) return;

        var name = window.prompt('Camera name / ID:', camera.name);
        if (name === null) return;

        name = name.trim();

        if (!name) {
          window.alert('Camera name cannot be empty.');
          return;
        }

        var duplicate = rooms.some(function (item) {
          return item.cameras.some(function (other) {
            return other !== camera &&
              other.id.toLowerCase() === name.toLowerCase() &&
              other.active !== false;
          });
        });

        if (duplicate) {
          window.alert('An active camera with that ID already exists.');
          return;
        }

        var source = window.prompt(
          'Camera source (leave blank if not configured):',
          camera.source || ''
        );

        if (source === null) return;

        camera.name = name;
        camera.id = name;
        camera.source = source.trim();

        save();
        window.route();
      };
    });

    document.querySelectorAll('[data-deactivate-camera]').forEach(function (button) {
      button.onclick = function () {
        var room = roomById(button.getAttribute('data-room-id'));
        if (!room) return;

        var cameraId = button.getAttribute('data-deactivate-camera');

        var camera = room.cameras.find(function (item) {
          return item.id === cameraId;
        });

        if (!camera) return;

        camera.active = camera.active === false;
        save();
        window.route();
      };
    });
  }

  function initialize() {
    load();

    if (!window.R || !window.VIEWS || !window.route) {
      console.error(
        'Room management could not initialize: app.js must load first.'
      );
      return;
    }

    window.ICON.rooms =
      '<path d="M3 21V7l9-4 9 4v14"/>' +
      '<path d="M3 10h18M9 21v-6h6v6"/>' +
      '<path d="M7 13h.01M17 13h.01"/>';

    window.VIEWS.push(['rooms', 'Rooms & Cameras']);

    window.R.rooms = function () {
      return renderPage();
    };

    var previousBind = window.bind;

    window.bind = function (page) {
      if (typeof previousBind === 'function') {
        previousBind(page);
      }

      if (page === 'rooms') {
        bindRoomPage();
      }
    };

    window.route();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
  } else {
    initialize();
  }

})();
