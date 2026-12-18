/**
 * SỔ DỤNG CỤ CÁCH ĐIỆN - kho dữ liệu bằng Google Sheets
 *
 * CÁCH CÀI (làm một lần):
 * 1. Tạo một Google Sheet trống, đặt tên "Sổ dụng cụ cách điện".
 * 2. Trong Sheet: Tiện ích mở rộng (Extensions) > Apps Script.
 * 3. Xóa hết mã có sẵn, dán toàn bộ nội dung file này vào.
 * 4. Đổi EDIT_CODE (và VIEW_CODE nếu cần) ở ngay bên dưới.
 * 5. Bấm Triển khai (Deploy) > Tùy chọn triển khai mới (New deployment).
 *    - Loại: Ứng dụng web (Web app)
 *    - Thực thi với tư cách: Tôi (Me)
 *    - Ai có quyền truy cập: Bất kỳ ai (Anyone)
 * 6. Bấm Triển khai, cấp quyền khi Google hỏi, rồi sao chép "URL ứng dụng web"
 *    (kết thúc bằng /exec). Dán URL đó vào SCRIPT_URL trong file index.html.
 *
 * Khi sửa mã sau này: Triển khai > Quản lý bản triển khai > biểu tượng bút chì
 * > Phiên bản: Phiên bản mới > Triển khai. URL giữ nguyên.
 *
 * Trang web "Sổ dụng cụ cách điện" tự tạo sheet "ThietBi" ở lần mở đầu tiên.
 * Bạn có thể xem và sửa dữ liệu trực tiếp trong sheet đó. Tên cột ở dòng 1 đổi
 * thoải mái, nhưng không chèn, xóa hay đổi chỗ cột (A đến Q).
 */

// Mã cho người được nhập, sửa, xóa thiết bị. HÃY ĐỔI, dùng chuỗi dài và khó đoán.
var EDIT_CODE = 'Hocmai@2026';
// Mã chỉ xem. Để trống ('') nếu không cần.
var VIEW_CODE = '';
// Mật khẩu để XÓA thiết bị. Để trống ('') thì mật khẩu xóa chính là EDIT_CODE.
var DELETE_CODE = '';


// ===== NHẮC LỊCH THỬ NGHIỆM QUA EMAIL =====
// Email nhận nhắc. Nhiều người thì ngăn cách bằng dấu phẩy, ví dụ 'a@gmail.com,b@gmail.com'.
var REMIND_EMAIL = 'DOI-EMAIL-CUA-BAN@gmail.com';
// Nhắc khi còn từ 0 đến bao nhiêu ngày là đến hạn thử. Mỗi thiết bị chỉ nhắc 1 lần cho mỗi kỳ hạn.
var REMIND_DAYS = 3;
// Giờ gửi mỗi ngày (0 đến 23, theo múi giờ Asia/Bangkok).
var REMIND_HOUR = 7;
// true: trong mỗi email có thêm danh sách thiết bị ĐÃ QUÁ HẠN chưa thử.
var REMIND_OVERDUE = false;
// Địa chỉ trang web, để gắn đường dẫn trong email.
var SITE_URL = 'https://qlatd.vercel.app';

var SHEET_NAME = 'ThietBi';
var HEADERS = [
  'plant', 'type', 'serial', 'model', 'voltage', 'location', 'testDate', 'cycle',
  'result', 'report', 'lab', 'note',
  'history', 'createdAt', 'updatedAt', 'lastAction', 'sample', 'id'
];
// Cột 1-12 cùng thứ tự và tên với tab "Sổ theo dõi" (trừ các cột công thức). Cột 13-18 là dữ liệu nội bộ của web.
var LABELS = [
  'Nhà máy', 'Loại thiết bị', 'Số hiệu', 'Mã hiệu', 'Cấp điện áp', 'Vị trí đặt',
  'Ngày thử nghiệm', 'Chu kỳ (tháng)', 'Kết quả', 'Số biên bản',
  'Đơn vị thử nghiệm', 'Ghi chú',
  'Lịch sử thử', 'Ngày tạo', 'Cập nhật lúc', 'Thao tác gần nhất', 'Dữ liệu mẫu', 'Mã nội bộ'
];
// Bố cục trước đó (Mã nội bộ ở cột 13), dùng để tự chuyển dữ liệu.
var MID_KEYS = ['plant', 'type', 'serial', 'model', 'voltage', 'location', 'testDate', 'cycle',
  'result', 'report', 'lab', 'note', 'id', 'history', 'createdAt', 'updatedAt', 'lastAction', 'sample'];
var MID_LABELS = [
  'Nhà máy', 'Loại thiết bị', 'Số hiệu', 'Mã hiệu', 'Cấp điện áp', 'Vị trí đặt',
  'Ngày thử nghiệm', 'Chu kỳ (tháng)', 'Kết quả', 'Số biên bản',
  'Đơn vị thử nghiệm', 'Ghi chú',
  'Mã nội bộ', 'Lịch sử thử', 'Ngày tạo', 'Cập nhật lúc', 'Thao tác gần nhất', 'Dữ liệu mẫu'
];
var PREV_KEYS = ['plant', 'type', 'serial', 'voltage', 'location', 'testDate', 'cycle',
  'result', 'report', 'lab', 'note', 'id', 'history', 'createdAt', 'updatedAt', 'lastAction', 'sample', 'model'];
// Bố cục ngay trước đó (Mã hiệu nằm ở cột cuối).
var PREV_LABELS = [
  'Nhà máy', 'Loại thiết bị', 'Số hiệu', 'Cấp điện áp', 'Vị trí đặt',
  'Ngày thử nghiệm', 'Chu kỳ (tháng)', 'Kết quả', 'Số biên bản',
  'Đơn vị thử nghiệm', 'Ghi chú',
  'Mã nội bộ', 'Lịch sử thử', 'Ngày tạo', 'Cập nhật lúc', 'Thao tác gần nhất', 'Dữ liệu mẫu', 'Mã hiệu'
];
// Bố cục cũ (trước khi đổi thứ tự cột), dùng để tự chuyển dữ liệu đã có.
var OLD_HEADERS = ['id', 'type', 'serial', 'voltage', 'location', 'testDate', 'cycle',
  'result', 'report', 'lab', 'note', 'history', 'createdAt', 'updatedAt', 'lastAction', 'sample', 'plant'];

/**
 * KIỂM TRA CÀI ĐẶT: chọn hàm "testSetup" ở thanh trên, bấm Chạy (Run).
 * Lần đầu Google sẽ xin cấp quyền, hãy cho phép. Sau đó mở "Nhật ký thực thi"
 * (Execution log) ở dưới. Phải thấy dòng bắt đầu bằng "OK".
 */
function testSetup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Script chưa gắn với Google Sheet. Hãy mở Apps Script từ TRONG Sheet: Tiện ích mở rộng > Apps Script.');
  }
  var sh = sheet_();
  var n = Math.max(sh.getLastRow() - 1, 0);
  Logger.log('OK: đã kết nối Google Sheet "' + ss.getName() + '", tab ' + SHEET_NAME + ' đang có ' + n + ' thiết bị.');
  var mc = String(EDIT_CODE == null ? '' : EDIT_CODE).trim();
  if (!mc) {
    Logger.log('CẢNH BÁO: EDIT_CODE đang trống, không ai nhập liệu được.');
  } else if (mc === 'DOI-MA-NHAP-LIEU-NAY') {
    Logger.log('CẢNH BÁO: EDIT_CODE đang là mã mặc định, hãy đổi sang mã của bạn.');
  } else {
    Logger.log('EDIT_CODE đã đặt, dài ' + mc.length + ' ký tự.');
  }
}

function doGet(e) {
  return handle_(e && e.parameter ? e.parameter : {});
}

function doPost(e) {
  var p;
  try {
    p = JSON.parse(e.postData.contents);
  } catch (err) {
    return out_({ ok: false, error: 'bad_request' });
  }
  return handle_(p);
}

function roleOf_(code) {
  code = String(code == null ? '' : code).trim();
  var editCode = String(EDIT_CODE == null ? '' : EDIT_CODE).trim();
  var viewCode = String(VIEW_CODE == null ? '' : VIEW_CODE).trim();
  if (editCode && code === editCode) return 'edit';
  if (viewCode && code === viewCode) return 'view';
  return null;
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function handle_(p) {
  var role = roleOf_(p.code);
  if (!role) return out_({ ok: false, error: 'unauthorized' });

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return out_({ ok: false, error: 'busy' });
  }
  try {
    var sh = sheet_();
    var action = p.action || 'list';
    if (action === 'list') {
      return out_({ ok: true, role: role, deleteGuard: true, items: readAll_(sh) });
    }
    if (role !== 'edit') return out_({ ok: false, error: 'read_only' });
    if (action === 'save') {
      save_(sh, p.id, p.data || {});
      mirrorSafe_(sh);
      return out_({ ok: true });
    }
    if (action === 'remove') {
      if (!deleteOk_(sh, p.id, p.deleteCode)) return out_({ ok: false, error: 'bad_delete_code' });
      remove_(sh, p.id);
      mirrorSafe_(sh);
      return out_({ ok: true });
    }
    return out_({ ok: false, error: 'bad_action' });
  } catch (err) {
    return out_({ ok: false, error: 'server_error', message: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    // Định dạng văn bản thuần để Google không tự đổi ngày hoặc số hiệu.
    sh.getRange(1, 1, sh.getMaxRows(), HEADERS.length).setNumberFormat('@');
    sh.setFrozenRows(1);
    stripRules_(sh);
    writeHeader_(sh);
  } else {
    stripRules_(sh);
    migrateLayout_(sh);
    ensureHeaders_(sh);
    vietHoa_(sh);
    formatBody_(sh);
  }
  return sh;
}

// Tab ThietBi chỉ là nơi lưu của web: bỏ mọi quy tắc xác thực dữ liệu (danh sách chọn 6/12/24, ngày...) còn sót lại
// khi người dùng sao chép định dạng từ tab khác. Nếu để lại, Sheet từ chối khi mã ghi giá trị và báo lỗi
// "Dữ liệu bạn đã nhập vào ô ... vi phạm các quy tắc xác thực dữ liệu".
function stripRules_(sh) {
  try {
    sh.getRange(1, 1, sh.getMaxRows(), Math.max(sh.getMaxColumns(), HEADERS.length)).clearDataValidations();
  } catch (e) {
    Logger.log('không xóa được quy tắc xác thực: ' + e);
  }
}

// Ghi giá trị vào tab biểu mẫu. Nếu ô có quy tắc xác thực không chấp nhận giá trị, bỏ quy tắc ở vùng đó rồi ghi lại,
// để việc đồng bộ không bao giờ dừng vì lỗi này.
function putValues_(rng, vals) {
  try {
    rng.setValues(vals);
  } catch (e) {
    rng.clearDataValidations();
    rng.setValues(vals);
  }
}
function putValue_(rng, v) {
  try {
    rng.setValue(v);
  } catch (e) {
    rng.clearDataValidations();
    rng.setValue(v);
  }
}

// Tiêu đề giống tab "Sổ theo dõi": nền xanh đậm, chữ trắng đậm, Times New Roman 10, căn giữa.
function writeHeader_(sh) {
  var r = sh.getRange(1, 1, 1, HEADERS.length);
  r.setValues([LABELS]);
  r.setFontFamily('Times New Roman').setFontSize(10).setFontWeight('bold')
    .setFontColor('#FFFFFF').setBackground('#1F2D5C')
    .setHorizontalAlignment('center').setVerticalAlignment('middle').setWrap(true);
  sh.setRowHeight(1, 34);
  formatBody_(sh);
}

// Toàn bộ vùng dữ liệu (không phải chỉ dòng đã ghi): phông chữ, canh giữa cả hai chiều, và độ rộng cột.
// Chạy một lần duy nhất: kiểm tra ô B2 đã canh giữa hay chưa để biết đã làm lần nào chưa, tránh áp lại
// mỗi lần lưu (và tránh đè độ rộng cột nếu sau này bạn tự kéo giãn tay).
function formatBody_(sh) {
  var probe;
  try { probe = sh.getRange(2, 1).getHorizontalAlignment(); } catch (e) { probe = null; }
  if (probe === 'center') return;
  var body = sh.getRange(2, 1, Math.max(sh.getMaxRows() - 1, 1), HEADERS.length);
  body.setFontFamily('Times New Roman').setFontSize(10)
    .setHorizontalAlignment('center').setVerticalAlignment('middle').setWrap(true);
  sizeColumns_(sh);
}

// Độ rộng mỗi cột vừa khít với chữ dài nhất thường gặp của cột đó (không quá hẹp, không quá thừa).
// Chạy lại khi mở tab lần đầu hoặc đổi cấu trúc cột; các lần ghi dữ liệu bình thường không đụng tới
// (so khớp độ rộng cột đầu để biết đã đặt rồi hay chưa, tránh tính toán lại mỗi lần lưu).
var COL_WIDTHS_ = {
  plant: 170, type: 150, serial: 110, model: 120, voltage: 95, location: 160,
  testDate: 100, cycle: 95, result: 90, report: 110, lab: 140, note: 220,
  history: 260, createdAt: 125, updatedAt: 125, lastAction: 120, sample: 85, id: 150
};
function sizeColumns_(sh) {
  HEADERS.forEach(function (h, i) {
    sh.setColumnWidth(i + 1, COL_WIDTHS_[h] || 120);
  });
}

// Tab ThietBi tạo từ bản mã cũ (cột A là "Mã nội bộ"): đổi sang thứ tự mới, giữ nguyên dữ liệu.
function migrateLayout_(sh) {
  var first = String(sh.getRange(1, 1).getValue());
  var oldFirst = 'Mã nội bộ';
  if (first !== oldFirst) { moveModel_(sh); return; }
  var last = sh.getLastRow();
  var cols = OLD_HEADERS.length;
  var old = last >= 2 ? sh.getRange(2, 1, last - 1, cols).getValues() : [];
  var rows = old.map(function (r) {
    return HEADERS.map(function (h) {
      var v = r[OLD_HEADERS.indexOf(h)];
      return v == null ? '' : v;
    });
  });
  if (rows.length) {
    sh.getRange(2, 1, rows.length, HEADERS.length).setNumberFormat('@').setValues(rows);
  }
  writeHeader_(sh);
}

// Tab ThietBi ở bố cục cũ (Mã hiệu ở cuối, hoặc Mã nội bộ ở giữa): đổi sang bố cục hiện tại, giữ nguyên dữ liệu.
function moveModel_(sh) {
  var n = 18;
  var head = sh.getRange(1, 1, 1, n).getValues()[0].map(String);
  var same = function (labels) {
    return labels.every(function (l, i) { return head[i] === l; });
  };
  var keys = null;
  if (same(MID_LABELS)) keys = MID_KEYS;
  else if (same(PREV_LABELS) || (same(PREV_LABELS.slice(0, n - 1)) && head[n - 1] === '')) keys = PREV_KEYS;
  if (!keys) return;
  var last = sh.getLastRow();
  var old = last >= 2 ? sh.getRange(2, 1, last - 1, n).getValues() : [];
  var rows = old.map(function (r) {
    return HEADERS.map(function (h) {
      var v = r[keys.indexOf(h)];
      return v == null ? '' : v;
    });
  });
  if (rows.length) sh.getRange(2, 1, rows.length, HEADERS.length).setNumberFormat('@').setValues(rows);
  writeHeader_(sh);
}

// Sheet cũ chưa có cột mới thì tự điền tên cột vào ô tiêu đề còn trống.
function ensureHeaders_(sh) {
  var rng = sh.getRange(1, 1, 1, HEADERS.length);
  var cur = rng.getValues()[0];
  var changed = false;
  for (var i = 0; i < HEADERS.length; i++) {
    if (cur[i] === '' || cur[i] == null) {
      cur[i] = LABELS[i];
      changed = true;
    }
  }
  if (changed) {
    rng.setValues([cur]);
    writeHeader_(sh);
  }
}

/* ===== Giá trị trong tab ThietBi viết bằng tiếng Việt, giống tab "Sổ theo dõi" =====
   Web làm việc với dạng chuẩn (ialy, glove, pass, 2026-10-08, ...). Hàm disp_ đổi sang chữ Việt khi ghi vào Sheet,
   hàm norm_ đổi ngược lại khi đọc. norm_ hiểu cả dữ liệu cũ viết bằng tiếng Anh nên không mất dữ liệu. */
var ACTION_NAMES_ = { add: 'Thêm mới', edit: 'Sửa', test: 'Ghi thử nghiệm' };
var DATE_RE_ = /^(\d{4})-(\d{2})-(\d{2})$/;
var VN_DATE_RE_ = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
var VN_TIME_RE_ = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})$/;
function p2_(n) { return n < 10 ? '0' + n : '' + n; }
function revMap_(m, v) {
  var t = String(v == null ? '' : v).trim(), low = t.toLowerCase();
  for (var k in m) if (m[k].toLowerCase() === low) return k;
  return t;
}
function dateToVN_(v) {
  var m = DATE_RE_.exec(String(v || ''));
  return m ? m[3] + '/' + m[2] + '/' + m[1] : String(v == null ? '' : v);
}
function dateFromVN_(v) {
  var t = String(v == null ? '' : v).trim(), m = VN_DATE_RE_.exec(t);
  return m ? m[3] + '-' + p2_(+m[2]) + '-' + p2_(+m[1]) : t;
}
function timeToVN_(v) {
  var t = String(v == null ? '' : v);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(t)) return t;
  var d = new Date(t);
  if (isNaN(d.getTime())) return t;
  return Utilities.formatDate(d, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm:ss');
}
function timeFromVN_(v) {
  var t = String(v == null ? '' : v).trim();
  if (!VN_TIME_RE_.test(t)) return t;
  try {
    return Utilities.parseDate(t, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm:ss').toISOString();
  } catch (e) { return t; }
}
// Lịch sử thử: mỗi lần thử một dòng "ngày | kết quả | số biên bản | đơn vị thử | chu kỳ".
function histToVN_(h) {
  var a = Array.isArray(h) ? h : [];
  return a.map(function (e) {
    return [dateToVN_(e.testDate), e.result === 'fail' ? 'Không đạt' : 'Đạt', e.report || '', e.lab || '',
      e.cycle ? e.cycle + ' tháng' : ''].join(' | ');
  }).join('\n');
}
function histFromVN_(v) {
  var t = String(v == null ? '' : v).trim();
  if (!t) return [];
  if (t.charAt(0) === '[') {
    try { var j = JSON.parse(t); return Array.isArray(j) ? j : []; } catch (e) { return []; }
  }
  var out = [];
  t.split(/\r?\n/).forEach(function (line) {
    var f = line.split('|').map(function (x) { return x.trim(); });
    var d = dateFromVN_(f[0]);
    if (!DATE_RE_.test(d)) return;
    var e = { testDate: d, result: /không|fail/i.test(f[1] || '') ? 'fail' : 'pass', report: f[2] || '', lab: f[3] || '' };
    var c = parseInt(f[4], 10);
    if (c >= 1) e.cycle = c;
    out.push(e);
  });
  return out;
}
// Từ Sheet -> dạng chuẩn của web
function norm_(h, v) {
  if (h === 'plant') return revMap_(PLANT_NAMES_, v);
  if (h === 'type') return revMap_(TYPE_NAMES_, v);
  if (h === 'result') { var r = String(v).trim().toLowerCase(); return (r === 'không đạt' || r === 'fail') ? 'fail' : (r === '' ? '' : 'pass'); }
  if (h === 'testDate') return dateFromVN_(v);
  if (h === 'createdAt' || h === 'updatedAt') return timeFromVN_(v);
  if (h === 'lastAction') return revMap_(ACTION_NAMES_, v);
  if (h === 'sample') { var s = String(v).trim().toLowerCase(); return (s === 'true' || s === 'có' || s === 'co') ? 'true' : 'false'; }
  return String(v == null ? '' : v);
}
// Từ dạng chuẩn -> chữ Việt trong Sheet
function disp_(h, v) {
  if (h === 'plant') return PLANT_NAMES_[v] || v || '';
  if (h === 'type') return TYPE_NAMES_[v] || v || '';
  if (h === 'result') return v === 'fail' ? 'Không đạt' : (v === '' || v == null ? '' : 'Đạt');
  if (h === 'testDate') return dateToVN_(v);
  if (h === 'createdAt' || h === 'updatedAt') return timeToVN_(v);
  if (h === 'lastAction') return ACTION_NAMES_[v] || v || '';
  if (h === 'sample') return String(v) === 'true' ? 'Có' : 'Không';
  return v == null ? '' : v;
}
// Tab ThietBi còn giá trị tiếng Anh (ialy, glove, pass, 2026-10-08, add, true...): đổi hết sang tiếng Việt, một lần.
function vietHoa_(sh) {
  var last = sh.getLastRow();
  if (last < 2) return;
  var plants = sh.getRange(2, 1, last - 1, 1).getValues();
  var need = plants.some(function (r) { return PLANT_NAMES_.hasOwnProperty(String(r[0])); });
  if (!need) {
    var sam = sh.getRange(2, HEADERS.indexOf('sample') + 1, last - 1, 1).getValues();
    need = sam.some(function (r) { var x = String(r[0]).toLowerCase(); return x === 'true' || x === 'false'; });
  }
  if (!need) return;
  var rng = sh.getRange(2, 1, last - 1, HEADERS.length);
  var vals = rng.getValues().map(function (r) {
    return HEADERS.map(function (h, i) {
      var c = cell_(r[i]);
      if (h === 'history') return histToVN_(histFromVN_(c));
      return disp_(h, norm_(h, c));
    });
  });
  rng.setNumberFormat('@').setValues(vals);
}

var IDX_ID = HEADERS.indexOf('id');

function cell_(v) {
  if (v instanceof Date) {
    return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return v == null ? '' : v;
}

function readAll_(sh) {
  var last = sh.getLastRow();
  if (last < 2) return [];
  var vals = sh.getRange(2, 1, last - 1, HEADERS.length).getValues();
  var out = [];
  vals.forEach(function (r) {
    if (!r[IDX_ID]) return;
    var o = {};
    HEADERS.forEach(function (h, i) {
      o[h] = h === 'history' ? String(cell_(r[i])) : norm_(h, cell_(r[i]));
    });
    o.history = histFromVN_(o.history);
    o.cycle = Number(o.cycle) || 0;
    o.sample = String(o.sample).toLowerCase() === 'true';
    out.push(o);
  });
  return out;
}

function findRow_(sh, id) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var ids = sh.getRange(2, IDX_ID + 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === id) return i + 2;
  }
  return 0;
}

function save_(sh, id, data) {
  id = String(id || '');
  if (!id) throw new Error('missing id');
  var vals = HEADERS.map(function (h) {
    if (h === 'id') return id;
    if (h === 'history') return histToVN_(data.history || []);
    var v = data[h];
    return disp_(h, v == null ? '' : String(v));
  });
  var row = findRow_(sh, id);
  if (!row) row = Math.max(sh.getLastRow(), 1) + 1;
  var rng = sh.getRange(row, 1, 1, HEADERS.length);
  rng.setNumberFormat('@');
  rng.setValues([vals]);
}

// Xóa dữ liệu mẫu thì không cần mật khẩu. Xóa thiết bị thật phải đúng mật khẩu xóa.
function deleteOk_(sh, id, given) {
  var row = findRow_(sh, String(id || ''));
  if (!row) return true;
  var sample = norm_('sample', sh.getRange(row, HEADERS.indexOf('sample') + 1).getValue()) === 'true';
  if (sample) return true;
  var need = String(DELETE_CODE == null ? '' : DELETE_CODE).trim() || String(EDIT_CODE == null ? '' : EDIT_CODE).trim();
  return need !== '' && String(given == null ? '' : given).trim() === need;
}

function remove_(sh, id) {
  var row = findRow_(sh, String(id || ''));
  if (row) sh.deleteRow(row);
}

/* ============ TỰ ĐIỀN VÀO TAB "Sổ theo dõi" (biểu mẫu có công thức) ============ */

// Tên tab biểu mẫu. Để '' nếu không dùng biểu mẫu này.
var VIEW_SHEET = 'Sổ theo dõi';
var VIEW_FIRST = 8, VIEW_LAST = 507;      // vùng dữ liệu của biểu mẫu (500 dòng)

// Sau mỗi lần thêm, sửa, xóa thiết bị trên web: điền lại các cột nhập tay của tab biểu mẫu.
// Các cột công thức (STT, Hạn thử tiếp theo, Trạng thái, Còn lại) không bị đụng tới.
function mirror_(sh) {
  if (!VIEW_SHEET) return;
  var ws = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(VIEW_SHEET);
  if (!ws) return;
  var plantOrder = { ialy: 0, ialymr: 1 };
  var typeOrder = { boot: 0, glove: 1, pen: 2, pole: 3, mat: 4 };
  var defCycle = { boot: 6, glove: 6, pen: 6, pole: 12, mat: 24 };
  var items = readAll_(sh).filter(function (it) { return !it.sample; });
  items.sort(function (a, b) {
    var pa = plantOrder[a.plant || 'ialy'], pb = plantOrder[b.plant || 'ialy'];
    if (pa !== pb) return (pa == null ? 9 : pa) - (pb == null ? 9 : pb);
    var ta = typeOrder[a.type], tb = typeOrder[b.type];
    if (ta !== tb) return (ta == null ? 9 : ta) - (tb == null ? 9 : tb);
    return String(a.serial).localeCompare(String(b.serial), 'vi', { numeric: true });
  });
  var n = VIEW_LAST - VIEW_FIRST + 1;
  if (items.length > n) items = items.slice(0, n);

  // Bản mới có cột "Mã hiệu" ở cột E; bản cũ thì không. Nhận biết qua tiêu đề dòng 7.
  var hdr = function (c) { return String(ws.getRange(VIEW_FIRST - 1, c).getValue()).replace(/\s+/g, ' ').trim().toLowerCase(); };
  if (hdr(4) === 'số hiệu' && hdr(5) !== 'mã hiệu') addModelCol_(ws, hdr);
  var hasModel = String(ws.getRange(VIEW_FIRST - 1, 5).getValue()).replace(/\s+/g, ' ').trim().toLowerCase() === 'mã hiệu';
  var K = function (n) { return hasModel ? n : (n >= 5 ? n - 1 : n); };   // n = số cột trong bản mới
  var B = [], CD = [], E = [], FG = [], LO = [], custom = [];
  for (var i = 0; i < n; i++) {
    var it = items[i], r = VIEW_FIRST + i;
    if (!it) {
      B.push(['']); CD.push(['', '']); E.push(['']); FG.push(['', '', '']); LO.push(['', '', '', '']);
      continue;
    }
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(it.testDate || ''));
    var cyc = Number(it.cycle) || 0;
    B.push([PLANT_NAMES_[it.plant || 'ialy'] || it.plant]);
    CD.push([TYPE_NAMES_[it.type] || it.type, it.serial]);
    E.push([it.model || '']);
    // Ngày ghi dạng số ngày kiểu Excel để không bị lệch theo múi giờ của Sheet.
    FG.push([it.voltage, it.location, m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000 + 25569 : '']);
    if (cyc >= 1 && cyc !== defCycle[it.type]) custom.push([r, cyc]);
    LO.push([it.result === 'fail' ? 'Không đạt' : 'Đạt', it.report, it.lab, it.note]);
  }
  var R = VIEW_FIRST;
  putValues_(ws.getRange(R, 2, n, 1), B);
  putValues_(ws.getRange(R, 3, n, 2).setNumberFormat('@'), CD);
  if (hasModel) putValues_(ws.getRange(R, 5, n, 1).setNumberFormat('@'), E);
  putValues_(ws.getRange(R, K(6), n, 3), FG);
  ws.getRange(R, K(8), n, 1).setNumberFormat('dd/MM/yyyy');
  // Đặt lại các cột công thức. Dấu ngăn cách tham số (, hay ;) tuỳ ngôn ngữ của Sheet,
  // nên thử trước trên một ô nháp để biết Sheet này hiểu dấu nào.
  var sep = formulaSep_(ws);
  if (!sep) throw new Error('Không ghi được công thức vào Sheet này (đã thử dấu , và ;)');
  var T = function (f) { return f.split('§').join(sep); };   // § là chỗ đặt dấu ngăn cách
  var F = VIEW_FIRST, c = function (n) { return 'RC' + K(n); };
  ws.getRange(F, 1, n, 1).setFormulaR1C1(T('=IF(' + c(4) + '=""§""§ROW()-' + (VIEW_FIRST - 1) + ')'));
  ws.getRange(F, K(9), n, 1).setFormulaR1C1(T(
    '=IF(' + c(3) + '=""§""§IF(' + c(3) + '="Sào cách điện"§12§IF(' + c(3) + '="Thảm cách điện"§24§6)))'));
  ws.getRange(F, K(10), n, 1).setNumberFormat('dd/MM/yyyy').setFormulaR1C1(T(
    '=IF(OR(' + c(8) + '=""§' + c(9) + '="")§""§EDATE(' + c(8) + '§' + c(9) + '))'));
  ws.getRange(F, K(11), n, 1).setFormulaR1C1(T(
    '=IF(' + c(4) + '=""§""§IF(' + c(12) + '="Không đạt"§"Không đạt"§IF(' + c(16) + '=""§""§IF(' + c(16) + '<0§"Quá hạn"§' +
    'IF(' + c(16) + '<=R2C' + K(16) + '§"Sắp đến hạn"§"Còn hạn")))))'));
  ws.getRange(F, K(16), n, 1).setNumberFormat('0').setFormulaR1C1(T('=IF(' + c(10) + '=""§""§' + c(10) + '-TODAY())'));
  // Chỉ thiết bị có chu kỳ khác mặc định mới ghi số riêng đè lên công thức cột chu kỳ.
  custom.forEach(function (x) { putValue_(ws.getRange(x[0], K(9)), x[1]); });
  putValues_(ws.getRange(R, K(12), n, 4).setNumberFormat('@'), LO);
}


// Tab biểu mẫu cũ chưa có cột "Mã hiệu": thêm ngay sau "Số hiệu" (Sheet tự dời công thức, định dạng, ô gộp).
// - Nếu lần chạy trước đã chèn cột nhưng chưa kịp ghi tiêu đề (cột E trống, cột F là "Cấp điện áp") thì dùng lại cột đó,
//   không chèn thêm lần nữa.
// - Chỉ chép định dạng từ dòng tiêu đề (dòng 7) trở xuống: các dòng 1-5 có ô gộp, chép vào đó sẽ bị Sheet báo
//   "không thể dán khi vùng dán giao một phần với một ô hợp nhất".
// - Phần định dạng hỏng cũng không làm dừng việc đồng bộ.
function addModelCol_(ws, hdr) {
  var reuse = hdr(5) === '' && hdr(6) === 'cấp điện áp';
  if (!reuse) ws.insertColumnAfter(4);
  ws.getRange(VIEW_FIRST - 1, 5).setValue('Mã hiệu');
  try {
    var rows = VIEW_LAST - VIEW_FIRST + 2;   // dòng tiêu đề + vùng dữ liệu
    ws.getRange(VIEW_FIRST - 1, 4, rows, 1).copyTo(ws.getRange(VIEW_FIRST - 1, 5, rows, 1), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    ws.getRange(VIEW_FIRST - 1, 5).setValue('Mã hiệu');
  } catch (e) {
    Logger.log('không chép được định dạng cột Mã hiệu: ' + e);
  }
  try { ws.setColumnWidth(5, 110); } catch (e2) {}
}

// Tìm dấu ngăn cách tham số mà Sheet này hiểu: ghi thử công thức vào ô nháp rồi đọc kết quả.
function formulaSep_(ws) {
  var cell = ws.getRange('R1');
  var found = '';
  [',', ';'].some(function (sep) {
    try {
      cell.setFormulaR1C1('=IF(TRUE' + sep + '1' + sep + '2)');
      SpreadsheetApp.flush();
      if (cell.getValue() === 1) { found = sep; return true; }
    } catch (e) {}
    return false;
  });
  cell.clearContent();
  return found;
}

// Lỗi ở tab biểu mẫu không làm hỏng việc lưu dữ liệu.
function mirrorSafe_(sh) {
  var ws = null;
  try { ws = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(VIEW_SHEET); } catch (e) { ws = null; }
  try {
    mirror_(sh);
    if (ws) ws.getRange('A3').setValue('');
  } catch (err) {
    Logger.log('mirror lỗi: ' + err);
    try { if (ws) ws.getRange('A3').setValue('Lỗi điền sổ: ' + err); } catch (e2) {}
  }
}

/** Chạy tay một lần để điền toàn bộ dữ liệu hiện có vào tab "Sổ theo dõi". */
function dongBoSo() {
  var sh = sheet_();
  mirror_(sh);
  Logger.log('Đã điền xong tab ' + VIEW_SHEET);
}

/* ===================== NHẮC LỊCH THỬ NGHIỆM QUA EMAIL ===================== */

var PLANT_NAMES_ = { ialy: 'Nhà máy Ialy', ialymr: 'Nhà máy Ialy mở rộng' };
var TYPE_NAMES_ = {
  boot: 'Ủng cách điện', glove: 'Găng tay cách điện', pen: 'Bút thử điện',
  pole: 'Sào cách điện', mat: 'Thảm cách điện'
};

function pad2_(n) { return n < 10 ? '0' + n : '' + n; }

function parseISO_(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return null;
  return Date.UTC(+m[1], +m[2] - 1, +m[3]);
}

function isoFromUTC_(ms) {
  var d = new Date(ms);
  return d.getUTCFullYear() + '-' + pad2_(d.getUTCMonth() + 1) + '-' + pad2_(d.getUTCDate());
}

function addMonths_(iso, n) {
  var p = iso.split('-'), y = +p[0], m = +p[1] - 1, d = +p[2];
  var t = new Date(Date.UTC(y, m + n, 1));
  var last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return t.getUTCFullYear() + '-' + pad2_(t.getUTCMonth() + 1) + '-' + pad2_(Math.min(d, last));
}

function fmtVN_(iso) {
  var p = String(iso).split('-');
  return p[2] + '/' + p[1] + '/' + p[0];
}

function esc_(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function todayISO_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

// Danh sách thiết bị kèm hạn thử tiếp theo và số ngày còn lại.
function dueList_(items, today) {
  var out = [];
  items.forEach(function (it) {
    if (it.sample) return;
    if (it.result === 'fail') return;               // không đạt: không có lịch thử tiếp
    if (parseISO_(it.testDate) == null) return;
    var cyc = Number(it.cycle) || 0;
    if (cyc < 1) return;
    var due = addMonths_(it.testDate, cyc);
    var days = Math.round((parseISO_(due) - parseISO_(today)) / 86400000);
    out.push({ it: it, due: due, days: days });
  });
  out.sort(function (a, b) { return a.days - b.days; });
  return out;
}

function reminderEmails_() {
  return String(REMIND_EMAIL || '').split(/[,;\s]+/).filter(function (x) {
    return /@/.test(x) && x.indexOf('DOI-EMAIL') < 0;
  }).join(',');
}

function whenText_(days) {
  if (days < 0) return 'quá hạn ' + (-days) + ' ngày';
  if (days === 0) return 'hôm nay';
  return 'còn ' + days + ' ngày';
}

function buildMail_(list, label) {
  var byPlant = {}, plantOrder = [];
  list.forEach(function (r) {
    var k = r.it.plant || '';
    if (!byPlant[k]) { byPlant[k] = []; plantOrder.push(k); }
    byPlant[k].push(r);
  });
  var html = '<div style="font-family:Arial,sans-serif;font-size:14px;color:#1a2230">';
  var text = '';
  html += '<p>' + esc_(label) + '</p>';
  text += label + '\n\n';
  plantOrder.forEach(function (k) {
    var pn = PLANT_NAMES_[k] || 'Chưa rõ nhà máy';
    html += '<h3 style="margin:16px 0 6px">' + esc_(pn) + ' (' + byPlant[k].length + ')</h3>' +
      '<table style="border-collapse:collapse;width:100%">' +
      '<tr style="background:#f1f4f9">' + ['Loại', 'Số hiệu', 'Điện áp', 'Vị trí', 'Thử gần nhất', 'Hạn thử', 'Còn lại'].map(function (h) {
        return '<th style="border:1px solid #d5dbe5;padding:6px 8px;text-align:left">' + h + '</th>';
      }).join('') + '</tr>';
    text += pn + ' (' + byPlant[k].length + ')\n';
    byPlant[k].forEach(function (r) {
      var it = r.it, over = r.days < 0;
      var cells = [TYPE_NAMES_[it.type] || it.type, it.serial, it.voltage, it.location, fmtVN_(it.testDate), fmtVN_(r.due), whenText_(r.days)];
      html += '<tr>' + cells.map(function (c, i) {
        var style = 'border:1px solid #d5dbe5;padding:6px 8px' + ((i === 6) ? ';font-weight:bold;color:' + (over ? '#b42318' : '#b54708') : '');
        return '<td style="' + style + '">' + esc_(c) + '</td>';
      }).join('') + '</tr>';
      text += ' - ' + cells.join(' | ') + '\n';
    });
    html += '</table>';
    text += '\n';
  });
  if (SITE_URL) {
    html += '<p style="margin-top:16px">Mở sổ theo dõi: <a href="' + esc_(SITE_URL) + '">' + esc_(SITE_URL) + '</a></p>';
    text += 'Mở sổ theo dõi: ' + SITE_URL + '\n';
  }
  html += '<p style="color:#6b7280;font-size:12px">Email tự động từ Sổ dụng cụ cách điện.</p></div>';
  return { html: html, text: text };
}

// Chạy mỗi ngày bằng trigger. Mỗi thiết bị chỉ được nhắc 1 lần cho mỗi kỳ hạn.
function dailyReminder() {
  var to = reminderEmails_();
  if (!to) { Logger.log('CHƯA GỬI: hãy đặt REMIND_EMAIL thành email của bạn.'); return 0; }
  var sh = sheet_();
  var today = todayISO_();
  var props = PropertiesService.getScriptProperties();
  var list = dueList_(readAll_(sh), today);

  var fresh = [], overdue = [];
  list.forEach(function (r) {
    var key = 'n|' + r.it.id + '|' + r.due;
    if (r.days >= 0 && r.days <= REMIND_DAYS) {
      if (!props.getProperty(key)) fresh.push(r);
    } else if (r.days < 0 && REMIND_OVERDUE) {
      overdue.push(r);
    }
  });
  if (!fresh.length) { Logger.log('Hôm nay không có thiết bị mới cần nhắc.'); return 0; }

  var all = fresh.concat(overdue);
  var label = 'Có ' + fresh.length + ' dụng cụ cách điện đến hạn thử nghiệm trong ' + REMIND_DAYS + ' ngày tới' +
    (overdue.length ? ', và ' + overdue.length + ' dụng cụ đã quá hạn chưa thử.' : '.') + ' Ngày kiểm tra: ' + fmtVN_(today) + '.';
  var body = buildMail_(all, label);
  MailApp.sendEmail({
    to: to,
    subject: '[Nhắc thử nghiệm] ' + fresh.length + ' dụng cụ cách điện đến hạn trong ' + REMIND_DAYS + ' ngày tới',
    body: body.text,
    htmlBody: body.html
  });
  fresh.forEach(function (r) { props.setProperty('n|' + r.it.id + '|' + r.due, today); });
  pruneNotified_(props, today);
  Logger.log('Đã gửi email nhắc ' + fresh.length + ' thiết bị tới ' + to);
  return fresh.length;
}

// Xóa các dấu "đã nhắc" của kỳ hạn đã qua hơn 90 ngày để bộ nhớ gọn.
function pruneNotified_(props, today) {
  var all = props.getProperties();
  Object.keys(all).forEach(function (k) {
    var p = k.split('|');
    if (p[0] !== 'n' || p.length < 3) return;
    var d = parseISO_(p[2]);
    if (d != null && (parseISO_(today) - d) / 86400000 > 90) props.deleteProperty(k);
  });
}

// CHẠY THỬ: gửi 1 email mẫu liệt kê thiết bị đến hạn trong 30 ngày tới (không đánh dấu đã nhắc).
function testReminder() {
  var to = reminderEmails_();
  if (!to) throw new Error('Hãy đặt REMIND_EMAIL thành email của bạn (dòng var REMIND_EMAIL ở đầu file).');
  var today = todayISO_();
  var list = dueList_(readAll_(sheet_()), today).filter(function (r) { return r.days <= 30; });
  var label = '[EMAIL THỬ] Thiết bị đến hạn thử trong 30 ngày tới hoặc đã quá hạn: ' + list.length + '. Ngày kiểm tra: ' + fmtVN_(today) + '.';
  var body = buildMail_(list, label);
  if (!list.length) { body.html = '<p>' + esc_(label) + '</p><p>Hiện chưa có thiết bị nào.</p>'; body.text = label; }
  MailApp.sendEmail({ to: to, subject: '[THỬ] Nhắc lịch thử nghiệm dụng cụ cách điện', body: body.text, htmlBody: body.html });
  Logger.log('OK: đã gửi email thử tới ' + to + ' với ' + list.length + ' thiết bị. Hãy kiểm tra hộp thư (cả mục Spam).');
}

// CHẠY 1 LẦN: tạo lịch tự động gửi mỗi ngày vào giờ REMIND_HOUR.
function setupReminder() {
  removeReminder();
  ScriptApp.newTrigger('dailyReminder').timeBased().everyDays(1).atHour(REMIND_HOUR).create();
  Logger.log('OK: đã đặt lịch gửi nhắc mỗi ngày khoảng ' + REMIND_HOUR + ' giờ (trong khung 1 giờ).');
}

function removeReminder() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'dailyReminder') ScriptApp.deleteTrigger(t);
  });
}

/* =====================================================================
 * BOT ZALO NHẮC HẠN (gộp chung dự án với sổ dụng cụ)
 * ===================================================================== */

/**
 * ZaloNhacHan.gs — Nhắc hạn thử nghiệm dụng cụ an toàn điện qua Zalo Bot
 * ---------------------------------------------------------------------------
 * Mức 1 – NHÓM PHỤ TRÁCH: 7:00 sáng, khi dụng cụ còn ≤ 7 ngày tới hạn thử nghiệm
 *          (mỗi dụng cụ chỉ nhắc một lần cho mỗi hạn).
 * Mức 2 – LÃNH ĐẠO: 7:00 sáng, khi QUÁ HẠN 2 NGÀY mà sổ vẫn chưa ghi kết quả thử mới
 *          (tức người phụ trách chưa thử / chưa cập nhật).
 *
 * File này đặt CHUNG dự án Apps Script với Code.gs đang chạy trang web.
 * Dữ liệu được đọc qua chính doPost(action:"list") của Code.gs, nên luôn khớp với web.
 *
 * CÀI ĐẶT (Dự án → Cài đặt dự án → Thuộc tính tập lệnh – Script properties):
 *   ZALO_BOT_TOKEN     Mã bot lấy từ Zalo Bot Creator (dạng 12345689:abc-xyz)
 *   MA_XEM             Mã truy cập (VIEW_CODE hoặc EDIT_CODE) để đọc sổ
 *                      (không cần khi file này nằm chung dự án với Code.gs của sổ)
 *   ZALO_NHOM          Nơi nhận nhắc hạn chung cho cả 2 nhà máy
 *   ZALO_NHOM_IALY     (tuỳ chọn) nơi nhận riêng Nhà máy Ialy — ưu tiên hơn ZALO_NHOM
 *   ZALO_NHOM_IALYMR   (tuỳ chọn) nơi nhận riêng Nhà máy Ialy mở rộng
 *     → Mỗi ô có thể là MÃ NHÓM, hoặc MÃ CHAT TỪNG NGƯỜI phụ trách
 *       (nhiều người: cách nhau bằng dấu phẩy). Dùng cách nhắn từng người
 *       khi chưa thêm được bot vào nhóm; mỗi người phải nhắn bot 1 lần trước.
 *   ZALO_LANH_DAO      Mã chat của lãnh đạo (nhiều người: cách nhau bằng dấu phẩy)
 *   WEB_APP_URL        (tuỳ chọn) địa chỉ /exec — chỉ cần khi file này nằm ở dự án khác
 *
 * Sau khi điền thuộc tính:
 *   1. Chạy layChatId()   → xem mã nhóm / mã lãnh đạo trong Nhật ký thực thi
 *   2. Chạy guiThu()      → kiểm tra bot gửi được vào nhóm và cho lãnh đạo
 *   3. Chạy xemTruoc()    → xem trước nội dung sẽ gửi hôm nay (không gửi thật)
 *   4. Chạy caiDat()      → bật lịch nhắc lúc 7:00 sáng mỗi ngày
 *   Nhắc lại: nhacLaiNgay() / nhacLaiNhom() / nhacLaiLanhDao(); quên: quenDungCu() / quenTatCa()
 */

var ZN = {
  TZ: "Asia/Ho_Chi_Minh",
  NHAC_TRUOC_NGAY: 7,  // mức 1: còn ≤ 7 ngày thì nhắc nhóm phụ trách
  GIO_GUI: 7,          // nhắc nhóm phụ trách lúc 7:00 sáng mỗi ngày (giờ Việt Nam)
  GIO_LANH_DAO: "7:00",  // báo lãnh đạo lúc 7:00 sáng (giờ:phút)
  GIO_KET_THUC: 21,    // nếu lượt gửi bị lỗi, thử lại mỗi 10 phút đến trước 21:00
  CACH_PHUT: 10,       // lịch kiểm tra mỗi 10 phút (Google chỉ cho 1, 5, 10, 15, 30)
  QUA_HAN_BAO_LANH_DAO: 2, // mức 2: quá hạn 2 ngày thì báo lãnh đạo
  BAO_TRE_TOI_DA: 3,   // nếu lỡ ngày chạy (Google trễ/lỗi), vẫn báo bù trong 3 ngày sau mốc đó
  API: "https://bot-api.zaloplatforms.com/bot",
  MAX_TIN: 1900        // Zalo giới hạn 2000 ký tự/tin, chừa lề an toàn
};
var ZN_LOAI = { glove: "Găng tay cách điện", boot: "Ủng cách điện", pen: "Bút thử điện", pole: "Sào cách điện", mat: "Thảm cách điện" };
var ZN_LOAI_NGAN = { glove: "găng", boot: "ủng", pen: "bút", pole: "sào", mat: "thảm" };
var ZN_CHU_KY = { glove: 6, boot: 6, pen: 6, pole: 12, mat: 24 };
var ZN_NHA_MAY = { ialy: "Nhà máy Ialy", ialymr: "Nhà máy Ialy mở rộng" };
var ZN_THU = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];

/* ============================ HÀM CHẠY TAY ============================ */

/**
 * Bật lịch nhắc lúc 7:00 sáng mỗi ngày (chạy lại sẽ thay mọi lịch cũ).
 * Lịch "hằng ngày" của Google chạy lệch ngẫu nhiên trong khung 1 giờ, nên ở đây
 * dùng lịch 10 phút: nhắc nhóm và báo lãnh đạo trong khoảng 7:00–7:10.
 * Mỗi dụng cụ chỉ được nhắc nhóm 1 lần và báo lãnh đạo 1 lần cho mỗi hạn.
 */
function caiDat() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "nhacHanHangNgay") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("nhacHanHangNgay").timeBased().everyMinutes(ZN.CACH_PHUT).create();
  var sp = PropertiesService.getScriptProperties();
  ["ZN_NGAY_DA_CHAY", "ZN_NGAY_NHOM", "ZN_NGAY_LD"].forEach(function (k) { sp.deleteProperty(k); });
  Logger.log("Đã bật nhắc hạn (giờ Việt Nam): nhóm phụ trách lúc " + ZN.GIO_GUI + ":00, 1 lần khi còn ≤ " +
    ZN.NHAC_TRUOC_NGAY + " ngày; lãnh đạo lúc " + ZN.GIO_LANH_DAO + ", 1 lần khi quá hạn " + ZN.QUA_HAN_BAO_LANH_DAO + " ngày.");
}

/** Tắt lịch tự chạy. */
function tatNhacHan() {
  var n = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "nhacHanHangNgay") { ScriptApp.deleteTrigger(t); n++; }
  });
  Logger.log("Đã tắt " + n + " lịch nhắc hạn.");
}

/**
 * Lấy mã (chat id) của nhóm và lãnh đạo.
 * CÁCH DÙNG: bấm Chạy hàm này TRƯỚC, rồi trong lúc nó đang chạy (gần 6 phút):
 *  - Trong nhóm: gõ @tên bot kèm một câu bất kỳ (ví dụ "@Nhắc hạn ATĐ Ialy xin chào").
 *  - Lãnh đạo: mở chat riêng với bot và gửi "xin chào".
 * Mã sẽ hiện dần trong Nhật ký thực thi.
 */
function layChatId() {
  var batDau = Date.now();
  var me = znGoiApi_("getMe", {}, true);
  if (!me || me.ok === false) {
    Logger.log("❌ Token không hợp lệ: " + ((me && (me.description || me.message)) || "không rõ lỗi") +
      ". Kiểm tra lại ZALO_BOT_TOKEN (chép đủ cả phần trước và sau dấu hai chấm).");
    return;
  }
  var ten = me.result && (me.result.account_name || me.result.display_name || me.result.name);
  Logger.log("✅ Token đúng. Bot: " + (ten || "(không rõ tên)"));
  znGoiApi_("deleteWebhook", {}, true); // getUpdates không chạy khi bot đang đặt webhook
  Logger.log("👉 BÂY GIỜ hãy @nhắc bot trong nhóm và nhờ lãnh đạo nhắn bot. Đang chờ tin gần 6 phút (Google chỉ cho chạy tối đa 6 phút)...");

  var daThay = {};
  var HET_GIO = 5 * 60 * 1000 + 50 * 1000; // 5 phút 50 giây — sát giới hạn 6 phút/lần chạy của Apps Script
  while (Date.now() - batDau < HET_GIO - 5000) {
    var conLai = Math.floor((HET_GIO - (Date.now() - batDau)) / 1000);
    var res = znGoiApi_("getUpdates", { timeout: String(Math.max(1, Math.min(30, conLai - 3))) }, true);
    if (res && res.ok === false && !/timeout|no.?update|not.?found/i.test(String(res.description || res.message || ""))) {
      Logger.log("Zalo báo: " + (res.description || res.message || JSON.stringify(res).slice(0, 200)));
    }
    var list = res && res.result ? (Array.isArray(res.result) ? res.result : [res.result]) : [];
    list.forEach(function (u) {
      var m = u.message || u, chat = m.chat || {};
      if (!chat.id || daThay[chat.id]) return;
      daThay[chat.id] = 1;
      var loai = String(chat.chat_type || chat.type || "");
      Logger.log("📌 Mã chat: " + chat.id + " | " + (/group/i.test(loai) ? "NHÓM" : "CÁ NHÂN") +
        " | Người gửi: " + ((m.from && (m.from.display_name || m.from.name)) || "?") + " | Nội dung: " + (m.text || ""));
    });
  }
  var n = Object.keys(daThay).length;
  Logger.log(n ? "Xong. Đã thấy " + n + " cuộc trò chuyện. Chép các mã ở trên vào Thuộc tính tập lệnh."
               : "Không nhận được tin nào. Kiểm tra: đã @nhắc đúng tên bot trong nhóm chưa, hoặc nhắn riêng cho bot thử.");
}

/* ============================ ZALO BOT API ============================ */


/** Gửi tin thử tới mọi nhóm và lãnh đạo đã cấu hình. */
function guiThu() {
  var p = znProps_();
  var dich = znDsNhom_(p).concat(znDsLanhDao_(p));
  if (!dich.length) throw new Error("Chưa điền ZALO_NHOM / ZALO_LANH_DAO trong Thuộc tính tập lệnh.");
  dich.forEach(function (d) {
    znGui_(d.id, "✅ Tin thử từ hệ thống nhắc hạn thử nghiệm dụng cụ an toàn điện.\nNơi nhận: " + d.ten + ".");
    Logger.log("Đã gửi thử tới " + d.ten + " (" + d.id + ")");
  });
}

/** Xem trước nội dung sẽ gửi hôm nay — KHÔNG gửi thật, KHÔNG đánh dấu đã gửi. */
function xemTruoc() { znChay_(false, "all"); }

/**
 * Hàm được lịch gọi mỗi 10 phút. Mỗi ngày: 1 lượt nhắc nhóm và 1 lượt báo lãnh đạo, từ 7:00.
 * Chạy tay hàm này thì gửi ngay cả hai (bỏ qua giờ), các dụng cụ đã nhắc sẽ không bị nhắc lại.
 */
function nhacHanHangNgay(e) {
  var tuLich = !!(e && e.triggerUid);
  if (!tuLich) { znChay_(true, "all"); return; }
  var now = new Date();
  var phut = +Utilities.formatDate(now, ZN.TZ, "H") * 60 + +Utilities.formatDate(now, ZN.TZ, "m");
  if (phut >= ZN.GIO_KET_THUC * 60) return;
  var ld = String(ZN.GIO_LANH_DAO).split(":"), phutLD = +ld[0] * 60 + (+ld[1] || 0);
  var sp = PropertiesService.getScriptProperties(), homNay = znHomNay_();
  if (phut >= ZN.GIO_GUI * 60 && sp.getProperty("ZN_NGAY_NHOM") !== homNay) {
    znChay_(true, "nhom");
    sp.setProperty("ZN_NGAY_NHOM", homNay);                                  // chỉ đánh dấu khi gửi thành công
  }
  if (phut >= phutLD && sp.getProperty("ZN_NGAY_LD") !== homNay) {
    znChay_(true, "ld");
    sp.setProperty("ZN_NGAY_LD", homNay);
  }
}

/**
 * NHẮC LẠI NGAY: gửi lại tin cho MỌI dụng cụ đang trong khoảng nhắc, kể cả dụng cụ đã nhắc rồi:
 *   - nhóm phụ trách: dụng cụ còn 1–7 ngày tới hạn
 *   - lãnh đạo: dụng cụ quá hạn 2–5 ngày mà sổ chưa ghi thử mới
 * Không ảnh hưởng lịch tự động.
 */
function nhacLaiNgay() { znChay_(true, "all", true); }
/** Chỉ nhắc lại nhóm phụ trách. */
function nhacLaiNhom() { znChay_(true, "nhom", true); }
/** Chỉ báo lại lãnh đạo. */
function nhacLaiLanhDao() { znChay_(true, "ld", true); }

/**
 * QUÊN MỘT DỤNG CỤ: xoá ghi nhớ "đã nhắc / đã báo" của dụng cụ có số hiệu này,
 * để lượt chạy tự động kế tiếp coi như chưa nhắc. Sửa số hiệu ở dòng SO_HIEU rồi bấm Chạy.
 */
var SO_HIEU_CAN_QUEN = "G26,5-PX1-01";
function quenDungCu() {
  var soHieu = String(SO_HIEU_CAN_QUEN).trim().toLowerCase();
  var ids = {};
  znDocThietBi_(znProps_()).forEach(function (it) { if (String(it.serial || "").trim().toLowerCase() === soHieu) ids[it.id] = 1; });
  if (!Object.keys(ids).length) { Logger.log("Không tìm thấy dụng cụ số hiệu " + SO_HIEU_CAN_QUEN + " trong sổ."); return; }
  var daGui = znDocDaGui_(), n = 0;
  Object.keys(daGui).forEach(function (k) { if (ids[k.split("|")[0]]) { delete daGui[k]; n++; } });
  PropertiesService.getScriptProperties().setProperty("ZN_DA_GUI", JSON.stringify(daGui));
  Logger.log("Đã quên " + n + " lần nhắc của " + SO_HIEU_CAN_QUEN + ". Lượt chạy tự động kế tiếp sẽ nhắc lại nếu dụng cụ còn trong khoảng nhắc.");
}
/** QUÊN TẤT CẢ: xoá toàn bộ ghi nhớ đã nhắc (lượt tự động kế tiếp sẽ nhắc lại mọi dụng cụ trong khoảng nhắc). */
function quenTatCa() {
  PropertiesService.getScriptProperties().deleteProperty("ZN_DA_GUI");
  Logger.log("Đã xoá toàn bộ ghi nhớ đã nhắc.");
}

/* ======================= CHẾ ĐỘ THỬ NGHIỆM (10 PHÚT) =======================
 * Dùng để kiểm tra bot: cứ 10 phút gửi lại lên nhóm danh sách dụng cụ
 * còn ≤ NHAC_TRUOC_NGAY ngày tới hạn. Tin có ghi "[THỬ NGHIỆM]", KHÔNG đánh dấu đã nhắc,
 * nên không ảnh hưởng lịch nhắc thật. Tự tắt sau ZN_TEST.SO_LAN lần gửi.
 *   batThuNghiem()  → bật (gửi ngay lần đầu)
 *   tatThuNghiem()  → tắt sớm
 */
var ZN_TEST = { CACH_PHUT: 10, SO_LAN: 6 };   // 6 lần × 10 phút ≈ 1 giờ

function batThuNghiem() {
  tatThuNghiem();
  var sp = PropertiesService.getScriptProperties();
  sp.setProperty("ZN_TEST_DEM", "0");
  sp.setProperty("ZN_TEST_LAN_CUOI", "0");
  ScriptApp.newTrigger("thuNghiemTuDong").timeBased().everyMinutes(ZN_TEST.CACH_PHUT).create();
  Logger.log("Đã bật thử nghiệm: khoảng " + ZN_TEST.CACH_PHUT + " phút gửi 1 lần, tự tắt sau " + ZN_TEST.SO_LAN + " lần.");
  thuNghiemTuDong();
}

function tatThuNghiem() {
  var n = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "thuNghiemTuDong") { ScriptApp.deleteTrigger(t); n++; }
  });
  if (n) Logger.log("Đã tắt chế độ thử nghiệm.");
}

function thuNghiemTuDong() {
  var sp = PropertiesService.getScriptProperties();
  var dem = +(sp.getProperty("ZN_TEST_DEM") || 0), cuoi = +(sp.getProperty("ZN_TEST_LAN_CUOI") || 0);
  if (dem >= ZN_TEST.SO_LAN) { tatThuNghiem(); return; }
  if (Date.now() - cuoi < (ZN_TEST.CACH_PHUT - 2) * 60000) return; // tránh gửi dồn khi vừa bật
  var p = znProps_(), homNay = znHomNay_(), thietBi = znDocThietBi_(p);
  dem++;
  sp.setProperty("ZN_TEST_DEM", String(dem));
  sp.setProperty("ZN_TEST_LAN_CUOI", String(Date.now()));
  var gui = 0;
  Object.keys(ZN_NHA_MAY).forEach(function (pl) {
    var ds = [];
    thietBi.forEach(function (it) {
      if (it.plant !== pl || it.sample === true || it.result === "fail" || !znNgayHopLe_(it.testDate)) return;
      var ck = parseInt(it.cycle, 10); if (!(ck >= 1)) ck = ZN_CHU_KY[it.type] || 12;
      var han = znCongThang_(it.testDate, ck), con = znChenhNgay_(han, homNay);
      if (con >= 1 && con <= ZN.NHAC_TRUOC_NGAY) ds.push({ it: it, han: han, con: con });
    });
    var nhom = znNhomCuaNhaMay_(p, pl);
    if (!ds.length || !nhom.length) return;
    var tin = "🧪 [THỬ NGHIỆM – lần " + dem + "/" + ZN_TEST.SO_LAN + "]\n" + znTinNhom_(pl, ds);
    nhom.forEach(function (id) { znGuiDai_(id, tin); });
    gui += ds.length;
  });
  Logger.log("Thử nghiệm lần " + dem + "/" + ZN_TEST.SO_LAN + ": " + (gui ? "đã gửi " + gui + " dụng cụ lên nhóm." : "không có dụng cụ nào còn ≤ " + ZN.NHAC_TRUOC_NGAY + " ngày."));
  if (dem >= ZN_TEST.SO_LAN) { tatThuNghiem(); Logger.log("Đã đủ " + ZN_TEST.SO_LAN + " lần, tự tắt thử nghiệm."); }
}

/* ============================ XỬ LÝ CHÍNH ============================ */

function znChay_(guiThat, phan, nhacLai) {
  phan = phan || "all";
  var lock = LockService.getScriptLock();
  if (guiThat && !lock.tryLock(30000)) { Logger.log("Đang có lượt nhắc khác chạy, bỏ qua."); return; }
  try {
    var p = znProps_();
    var homNay = znHomNay_();
    var daGui = znDocDaGui_();
    var thietBi = znDocThietBi_(p);

    var muc1 = [], muc2 = [];
    thietBi.forEach(function (it) {
      if (it.sample === true || !ZN_NHA_MAY[it.plant] || it.result === "fail") return;
      if (!znNgayHopLe_(it.testDate)) return;
      var ck = parseInt(it.cycle, 10); if (!(ck >= 1)) ck = ZN_CHU_KY[it.type] || 12;
      var han = znCongThang_(it.testDate, ck);
      var con = znChenhNgay_(han, homNay);
      var khoa = (it.id || (it.plant + "|" + it.type + "|" + it.serial)) + "|" + han;
      var x = { it: it, han: han, con: con, khoa: khoa };
      if (phan !== "ld" && con >= 1 && con <= ZN.NHAC_TRUOC_NGAY && (nhacLai || !daGui[khoa + "|nhom"])) muc1.push(x);
      if (phan !== "nhom" && con <= -ZN.QUA_HAN_BAO_LANH_DAO && con >= -(ZN.QUA_HAN_BAO_LANH_DAO + ZN.BAO_TRE_TOI_DA) && (nhacLai || !daGui[khoa + "|lanhdao"])) muc2.push(x);
    });

    // ---- Mức 1: nhóm phụ trách (theo từng nhà máy) ----
    Object.keys(ZN_NHA_MAY).forEach(function (pl) {
      var ds = muc1.filter(function (x) { return x.it.plant === pl; });
      if (!ds.length) return;
      var nhom = znNhomCuaNhaMay_(p, pl);
      var tin = znTinNhom_(pl, ds);
      if (!guiThat) { Logger.log("[XEM TRƯỚC] → " + (nhom.join(", ") || "(chưa cấu hình)") + "\n" + tin); return; }
      if (!nhom.length) { Logger.log("Chưa cấu hình nơi nhận cho " + ZN_NHA_MAY[pl] + ", bỏ qua " + ds.length + " dụng cụ."); return; }
      nhom.forEach(function (id) { znGuiDai_(id, tin); });
      ds.forEach(function (x) { daGui[x.khoa + "|nhom"] = homNay; });
      znLuuDaGui_(daGui);
      Logger.log("Đã nhắc nhóm " + ZN_NHA_MAY[pl] + ": " + ds.length + " dụng cụ.");
    });

    // ---- Mức 2: lãnh đạo (đến hạn mà chưa thử) ----
    if (muc2.length) {
      var tinLD = znTinLanhDao_(muc2, daGui, homNay);
      var ld = znDsLanhDao_(p);
      if (!guiThat) Logger.log("[XEM TRƯỚC] → LÃNH ĐẠO " + (ld.map(function (d) { return d.id; }).join(", ") || "(chưa cấu hình)") + "\n" + tinLD);
      else if (!ld.length) Logger.log("Chưa cấu hình ZALO_LANH_DAO, bỏ qua báo cáo " + muc2.length + " dụng cụ.");
      else {
        ld.forEach(function (d) { znGuiDai_(d.id, tinLD); });
        muc2.forEach(function (x) { daGui[x.khoa + "|lanhdao"] = homNay; });
        znLuuDaGui_(daGui);
        Logger.log("Đã báo lãnh đạo: " + muc2.length + " dụng cụ quá hạn chưa thử.");
      }
    }
    if (!muc1.length && !muc2.length) Logger.log("Hôm nay " + znFmt_(homNay) + " không có dụng cụ nào cần " + (phan === "nhom" ? "nhắc nhóm" : phan === "ld" ? "báo lãnh đạo" : "nhắc") + ".");
  } finally {
    if (guiThat) lock.releaseLock();
  }
}

/* ============================ NỘI DUNG TIN ============================ */

function znTinNhom_(pl, ds) {
  var theoNgay = znGomTheoNgay_(ds);
  var lines = ["⚠️ NHẮC HẠN THỬ NGHIỆM DỤNG CỤ AN TOÀN ĐIỆN", ZN_NHA_MAY[pl] + " — " + ds.length + " dụng cụ sắp đến hạn thử"];
  theoNgay.forEach(function (g) {
    lines.push("");
    lines.push("📅 Hạn " + ZN_THU[znThu_(g.han)].toLowerCase() + " " + znFmt_(g.han) + " (còn " + g.con + " ngày) — " + g.ds.length + " dụng cụ: " + znThanhPhan_(g.ds));
    g.ds.forEach(function (x, i) { lines.push(znDongThietBi_(x.it, i)); });
  });
  lines.push("");
  lines.push("Đề nghị người phụ trách bố trí thử nghiệm và cập nhật kết quả lên sổ trước hạn. Nếu quá hạn " + ZN.QUA_HAN_BAO_LANH_DAO + " ngày mà sổ chưa ghi kết quả mới, hệ thống sẽ báo cáo lãnh đạo.");
  return lines.join("\n");
}

function znTinLanhDao_(ds, daGui, homNay) {
  var lines = ["🔴 BÁO CÁO: DỤNG CỤ QUÁ HẠN THỬ NGHIỆM CHƯA CẬP NHẬT KẾT QUẢ",
    "Ngày " + znFmt_(homNay) + ", các dụng cụ dưới đây đã quá hạn thử nghiệm nhưng sổ chưa ghi nhận kết quả thử mới."];
  Object.keys(ZN_NHA_MAY).forEach(function (pl) {
    var mine = ds.filter(function (x) { return x.it.plant === pl; });
    if (!mine.length) return;
    lines.push("");
    lines.push("🏭 " + ZN_NHA_MAY[pl] + " — " + mine.length + " dụng cụ: " + znThanhPhan_(mine));
    znGomTheoNgay_(mine).forEach(function (g) {
      var nhac = g.ds.map(function (x) { return daGui[x.khoa + "|nhom"]; }).filter(Boolean).sort()[0];
      lines.push("📅 Hạn " + znFmt_(g.han) + " (đã quá " + (-g.con) + " ngày)" +
        (nhac ? " — đã nhắc nhóm phụ trách ngày " + znFmt_(nhac) : ""));
      g.ds.forEach(function (x, i) { lines.push(znDongThietBi_(x.it, i)); });
    });
  });
  lines.push("");
  lines.push("Đề nghị lãnh đạo đôn đốc thử nghiệm. Dụng cụ quá hạn chưa thử không được đưa vào sử dụng.");
  return lines.join("\n");
}

function znDongThietBi_(it, i) {
  var ap = String(it.voltage || "").trim().replace(/\s*kv$/i, " kV");
  return (i + 1) + ". " + (ZN_LOAI[it.type] || "Dụng cụ") + " " + (it.serial || "—") +
    (ap ? " (" + ap + ")" : "") + (it.location ? " – " + it.location : "");
}

function znGomTheoNgay_(ds) {
  var m = {};
  ds.forEach(function (x) { (m[x.han] = m[x.han] || { han: x.han, con: x.con, ds: [] }).ds.push(x); });
  return Object.keys(m).sort().map(function (k) {
    m[k].ds.sort(function (a, b) {
      var t = Object.keys(ZN_LOAI).indexOf(a.it.type) - Object.keys(ZN_LOAI).indexOf(b.it.type);
      return t || String(a.it.serial || "").localeCompare(String(b.it.serial || ""), "vi", { numeric: true });
    });
    return m[k];
  });
}

function znThanhPhan_(ds) {
  var c = {};
  ds.forEach(function (x) { c[x.it.type] = (c[x.it.type] || 0) + 1; });
  return Object.keys(ZN_LOAI).filter(function (k) { return c[k]; }).map(function (k) { return c[k] + " " + ZN_LOAI_NGAN[k]; }).join(", ");
}

/* ============================ ZALO BOT API ============================ */

function znGoiApi_(method, body, boQuaLoi) {
  var token = znProps_().ZALO_BOT_TOKEN;
  if (!token) throw new Error("Chưa điền ZALO_BOT_TOKEN trong Thuộc tính tập lệnh.");
  var r = UrlFetchApp.fetch(ZN.API + token + "/" + method, {
    method: "post", contentType: "application/json", payload: JSON.stringify(body || {}), muteHttpExceptions: true
  });
  var txt = r.getContentText(), res;
  try { res = JSON.parse(txt); } catch (e) { res = { ok: false, description: txt.slice(0, 200) }; }
  if (!boQuaLoi && (r.getResponseCode() >= 300 || res.ok === false)) {
    throw new Error("Zalo Bot API " + method + " lỗi " + r.getResponseCode() + ": " + (res.description || res.message || txt.slice(0, 200)));
  }
  return res;
}

function znGui_(chatId, text) { return znGoiApi_("sendMessage", { chat_id: String(chatId), text: text }); }

/** Tách tin dài thành nhiều tin ≤ MAX_TIN ký tự, cắt theo dòng. */
function znGuiDai_(chatId, text) {
  var parts = [], cur = "";
  text.split("\n").forEach(function (ln) {
    if ((cur + "\n" + ln).length > ZN.MAX_TIN && cur) { parts.push(cur); cur = ln; }
    else cur = cur ? cur + "\n" + ln : ln;
  });
  if (cur) parts.push(cur);
  parts.forEach(function (t, i) {
    znGui_(chatId, parts.length > 1 ? "(" + (i + 1) + "/" + parts.length + ") " + t : t);
    if (i < parts.length - 1) Utilities.sleep(800);
  });
}

/* ============================ ĐỌC DỮ LIỆU SỔ ============================ */

function znDocThietBi_(p) {
  // Nằm chung dự án với Code.gs của sổ: đọc thẳng tab ThietBi (không qua doPost, không cần MA_XEM).
  if (typeof readAll_ === "function" && typeof sheet_ === "function") {
    return readAll_(sheet_());
  }
  var body = JSON.stringify({ action: "list", code: p.MA_XEM || "" }), txt;
  if (typeof doPost === "function") {
    var out = doPost({ postData: { contents: body, type: "text/plain" }, parameter: {} });
    txt = out && typeof out.getContent === "function" ? out.getContent() : String(out);
  } else if (p.WEB_APP_URL) {
    txt = UrlFetchApp.fetch(p.WEB_APP_URL, { method: "post", contentType: "text/plain;charset=utf-8", payload: body, muteHttpExceptions: true }).getContentText();
  } else {
    throw new Error("Không tìm thấy doPost trong dự án. Đặt file này cùng dự án với Code.gs hoặc điền WEB_APP_URL.");
  }
  var res = JSON.parse(txt);
  if (!res || res.ok !== true) throw new Error("Không đọc được sổ: " + ((res && (res.error || res.message)) || txt.slice(0, 200)) + ". Kiểm tra MA_XEM.");
  return Array.isArray(res.items) ? res.items : [];
}

/* ============================ TIỆN ÍCH ============================ */

function znProps_() { return PropertiesService.getScriptProperties().getProperties(); }

function znTach_(v) { return String(v || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean); }
function znNhomCuaNhaMay_(p, pl) { return znTach_((pl === "ialy" ? p.ZALO_NHOM_IALY : p.ZALO_NHOM_IALYMR) || p.ZALO_NHOM); }

function znDsNhom_(p) {
  var seen = {}, out = [];
  Object.keys(ZN_NHA_MAY).forEach(function (pl) {
    znNhomCuaNhaMay_(p, pl).forEach(function (id) {
      if (!seen[id]) { seen[id] = { id: id, nm: [] }; out.push(seen[id]); }
      seen[id].nm.push(ZN_NHA_MAY[pl]);
    });
  });
  return out.map(function (d) { return { id: d.id, ten: "người/nhóm phụ trách " + d.nm.join(" và ") }; });
}

function znDsLanhDao_(p) {
  return znTach_(p.ZALO_LANH_DAO).map(function (id) { return { id: id, ten: "lãnh đạo" }; });
}

/** Nhật ký "đã gửi" lưu trong Thuộc tính tập lệnh; tự xoá mục cũ hơn 120 ngày. */
function znDocDaGui_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty("ZN_DA_GUI") || "{}"); } catch (e) { return {}; }
}
function znLuuDaGui_(m) {
  var gioiHan = znCongNgay_(znHomNay_(), -120);
  Object.keys(m).forEach(function (k) { if (m[k] < gioiHan) delete m[k]; });
  PropertiesService.getScriptProperties().setProperty("ZN_DA_GUI", JSON.stringify(m));
}

function znHomNay_() { return Utilities.formatDate(new Date(), ZN.TZ, "yyyy-MM-dd"); }
function znNgayHopLe_(s) { return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s); }
function znUTC_(s) { var p = s.split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
function znIso_(t) { var d = new Date(t); return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2); }
function znChenhNgay_(a, b) { return Math.round((znUTC_(a) - znUTC_(b)) / 86400000); }
function znCongNgay_(s, n) { return znIso_(znUTC_(s) + n * 86400000); }
/** Cộng tháng giống trang web: ngày 31 + 1 tháng → ngày cuối tháng sau. */
function znCongThang_(s, n) {
  var p = s.split("-"), y = +p[0], m = +p[1] - 1, d = +p[2];
  var t = new Date(Date.UTC(y, m + n, 1)), last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return znIso_(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, last)));
}
function znFmt_(s) { var p = s.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
function znThu_(s) { return new Date(znUTC_(s)).getUTCDay(); }
