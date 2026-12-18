/**
 * HỒ SƠ SCAN THỬ NGHIỆM DỤNG CỤ AN TOÀN ĐIỆN
 * Lưu bản scan (PDF, ảnh) sau khi thử nghiệm vào Google Drive, chia theo nhà máy.
 * Đây là một dự án Apps Script RIÊNG, không sửa gì Code.gs của web hiện tại.
 *
 * CÀI ĐẶT (làm 1 lần):
 *   1. Vào https://script.google.com → Dự án mới → đặt tên "Hồ sơ scan ATĐ".
 *   2. Xóa nội dung Mã.gs, dán toàn bộ file này vào, bấm Lưu.
 *   3. (Không cần tạo mã riêng) Mã truy cập được kiểm tra bằng chính web chính:
 *      mã nào đăng nhập được web thì dùng được hồ sơ scan, cùng quyền sửa/xem.
 *   4. Chọn hàm khoiTao → ▶ Chạy → cấp quyền. Nhật ký hiện đường dẫn thư mục Drive.
 *   5. Triển khai → Tùy chọn triển khai mới → Loại: Ứng dụng web
 *        Thực thi với tư cách: Tôi   ·   Người có quyền truy cập: Bất kỳ ai
 *      → Triển khai → chép "URL ứng dụng web" (…/exec) gửi để gắn vào web.
 *
 * File lưu tại Google Drive của bạn:
 *   Hồ sơ thử nghiệm dụng cụ ATĐ / Nhà máy Ialy
 *   Hồ sơ thử nghiệm dụng cụ ATĐ / Nhà máy Ialy mở rộng
 * Xóa trên web = chuyển vào Thùng rác của Drive (khôi phục được trong 30 ngày).
 * Chọn "Tự nhận diện" khi tải lên: script quét chữ trong bản scan (OCR của Google Drive)
 * và so với số hiệu dụng cụ trên web để tự xếp file vào đúng nhà máy.
 *
 * QUY ƯỚC TÊN TỆP (tự đổi khi tải lên / khi Sửa):
 *   [MÃ NHÀ MÁY]_[ngày thử nghiệm dd-mm-yyyy]_[số thứ tự]_[tên hồ sơ không dấu].[đuôi]
 *   VD: IALYMR_08-12-2026_01_Bang-theo-doi-thu-nghiem-TTDK.pdf
 *   Tên gốc của tệp vẫn được ghi lại trong phần mô tả. Chạy doiTenTatCa() một lần
 *   để đổi tên các tệp đã tải lên trước đây.
 */

var HS = {
  WEB_CHINH: "https://script.google.com/macros/s/AKfycbzmUM5G25_RZKNrGPwwIVRKA2RNSSWPd180xLxksfQrRiUgg2yjHG6C8b1LTcfqG_Db/exec", // Apps Script của web chính
  NHO_MA_PHUT: 10,                              // nhớ kết quả kiểm tra mã 10 phút cho nhanh
  THU_MUC_GOC: "Hồ sơ thử nghiệm dụng cụ ATĐ",
  NHA_MAY: { ialy: "Nhà máy Ialy", ialymr: "Nhà máy Ialy mở rộng" },
  MA_NM: { ialy: "IALY", ialymr: "IALYMR" },   // mã nhà máy đứng đầu tên tệp
  TEN_TOI_DA: 60,                              // độ dài tối đa phần tên hồ sơ trong tên tệp
  MAX_MB: 20,                                   // dung lượng tối đa mỗi file
  KIEU: /^(application\/pdf|image\/(jpeg|png|webp|heic|heif|gif|tiff))$/i
};

/* ============================ HÀM CHẠY TAY ============================ */

/** Chạy 1 lần để cấp quyền và tạo thư mục trên Drive. */
function khoiTao() {
  var goc = hsGoc_();
  Object.keys(HS.NHA_MAY).forEach(function (k) { hsThuMuc_(k); });
  Logger.log("✅ Thư mục lưu hồ sơ: " + goc.getUrl());
  var r = UrlFetchApp.fetch(HS.WEB_CHINH, { muteHttpExceptions: true });
  Logger.log(r.getResponseCode() === 200 ? "✅ Kết nối được web chính để kiểm tra mã truy cập."
    : "⚠️ Không kết nối được web chính (mã " + r.getResponseCode() + "). Kiểm tra HS.WEB_CHINH ở đầu file.");
  Logger.log("Tiếp theo: Triển khai → Tùy chọn triển khai mới → Ứng dụng web (Thực thi: Tôi · Truy cập: Bất kỳ ai).");
}

/** Chạy tay 1 lần: đổi tên các tệp đã có theo quy ước chung. */
function doiTenTatCa() {
  var n = 0;
  Object.keys(HS.NHA_MAY).forEach(function (pl) {
    var it = hsThuMuc_(pl).getFiles(), ds = [];
    while (it.hasNext()) { var f = it.next(); if (!f.isTrashed()) ds.push(f); }
    ds.sort(function (a, b) { return a.getDateCreated() - b.getDateCreated(); });
    ds.forEach(function (f) {
      if (hsDungQuyUoc_(f.getName(), pl)) return;
      var m = hsMoTa_(f);
      if (!m.origName) m.origName = f.getName();
      f.setName(hsTenChuan_(pl, m.date || hsNgay_(f.getDateCreated()), m.title || f.getName(), f.getName(), f.getMimeType(), f.getId()));
      f.setDescription(JSON.stringify(m));
      n++;
    });
  });
  Logger.log("✅ Đã đổi tên " + n + " tệp theo quy ước.");
}

/* ============================ WEB APP ============================ */

function doGet() { return hsOut_({ ok: true, app: "HoSoScan" }); }

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    var role = hsQuyen_(req.code);
    if (!role) return hsOut_({ ok: false, error: "bad_code" });
    switch (req.action) {
      case "list":   return hsOut_({ ok: true, role: role, files: hsDanhSach_() });
      case "get":    return hsOut_({ ok: true, file: hsLay_(req.id) });
      case "upload":
        if (role !== "edit") return hsOut_({ ok: false, error: "read_only" });
        return hsOut_({ ok: true, file: hsTaiLen_(req) });
      case "update":
        if (role !== "edit") return hsOut_({ ok: false, error: "read_only" });
        return hsOut_({ ok: true, file: hsSua_(req) });
      case "delete":
        if (role !== "edit") return hsOut_({ ok: false, error: "read_only" });
        hsXoa_(req.id);
        return hsOut_({ ok: true });
      default: return hsOut_({ ok: false, error: "bad_action" });
    }
  } catch (err) {
    return hsOut_({ ok: false, error: err && err.code ? err.code : "server_error", message: String(err && err.message || err) });
  }
}

/* ============================ XỬ LÝ ============================ */

/**
 * Kiểm tra mã truy cập bằng chính web chính (Code.gs): gửi lệnh "list" với mã đó,
 * web chính trả role "edit" (có quyền sửa) hoặc "view" (chỉ xem); mã sai thì không có quyền.
 * Vẫn nhận MA_SUA / MA_XEM nếu có khai báo trong Thuộc tính tập lệnh (không bắt buộc).
 */
function hsQuyen_(code) {
  code = String(code || "").trim();
  if (!code) return "";
  var p = PropertiesService.getScriptProperties().getProperties();
  var tach = function (v) { return String(v || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean); };
  if (tach(p.MA_SUA).indexOf(code) >= 0) return "edit";
  if (tach(p.MA_XEM).indexOf(code) >= 0) return "view";
  var cache = CacheService.getScriptCache();
  var key = "q_" + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, code, Utilities.Charset.UTF_8));
  var nho = cache.get(key);
  if (nho !== null) return nho === "-" ? "" : nho;
  var role = "";
  try {
    var res = UrlFetchApp.fetch(HS.WEB_CHINH, { method: "post", contentType: "text/plain;charset=utf-8",
      payload: JSON.stringify({ action: "list", code: code }), muteHttpExceptions: true, followRedirects: true });
    var j = JSON.parse(res.getContentText() || "{}");
    if (j && j.ok !== false && !j.error) {
      if (j.role === "edit") role = "edit";
      else if (j.role === "view" || Array.isArray(j.items)) role = "view";
    }
  } catch (e) { throw { code: "server_error", message: "Không kiểm tra được mã truy cập với web chính: " + (e && e.message || e) }; }
  cache.put(key, role || "-", HS.NHO_MA_PHUT * 60);
  return role;
}

function hsDanhSach_() {
  var out = [];
  Object.keys(HS.NHA_MAY).forEach(function (pl) {
    var it = hsThuMuc_(pl).getFiles();
    while (it.hasNext()) {
      var f = it.next();
      if (f.isTrashed()) continue;
      out.push(hsThongTin_(f, pl));
    }
  });
  out.sort(function (a, b) { return (b.date || "").localeCompare(a.date || "") || (b.uploadedAt || "").localeCompare(a.uploadedAt || ""); });
  return out;
}

function hsThongTin_(f, pl) {
  var m = {};
  try { m = JSON.parse(f.getDescription() || "{}"); } catch (e) { m = {}; }
  return {
    id: f.getId(), name: f.getName(), mime: f.getMimeType(), size: f.getSize(),
    plant: pl, date: m.date || "", title: m.title || f.getName(), note: m.note || "",
    uploadedAt: m.uploadedAt || f.getDateCreated().toISOString(), uploader: m.uploader || "", auto: m.auto || "", origName: m.origName || ""
  };
}

function hsTaiLen_(req) {
  var pl = String(req.plant || "");
  if (pl !== "auto" && !HS.NHA_MAY[pl]) throw { code: "bad_plant", message: "Chưa chọn nhà máy." };
  var mime = String(req.mime || "");
  if (!HS.KIEU.test(mime)) throw { code: "bad_type", message: "Chỉ nhận file PDF hoặc ảnh (JPG, PNG…)." };
  var bytes = Utilities.base64Decode(String(req.data || ""));
  if (!bytes.length) throw { code: "empty", message: "File trống." };
  if (bytes.length > HS.MAX_MB * 1024 * 1024) throw { code: "too_big", message: "File lớn hơn " + HS.MAX_MB + " MB." };
  var date = /^\d{4}-\d{2}-\d{2}$/.test(req.date || "") ? req.date : "";
  var ten = String(req.name || "scan").replace(/[\\\/:*?"<>|]+/g, "_").slice(0, 150);
  var nguoi = String(req.uploader || "").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!nguoi) throw { code: "no_uploader", message: "Nhập tên người tải lên." };
  var nd = null;
  if (pl === "auto") {
    // Quét chữ: ảnh dùng bản thu nhỏ trình duyệt gửi kèm (nhanh, OCR chính xác hơn); PDF dùng chính file
    var ocrBytes = req.ocr ? Utilities.base64Decode(String(req.ocr)) : bytes;
    var ocrMime = req.ocr ? "image/jpeg" : mime;
    nd = hsNhanDien_(hsQuetChu_(ocrBytes, ocrMime), req.code);
    if (!nd.plant) throw { code: "unknown_plant", message: nd.reason };
    pl = nd.plant;
  }
  var title = String(req.title || "").trim().slice(0, 200) ||
    ("Hồ sơ thử nghiệm " + HS.NHA_MAY[pl] + (date ? " – " + date.split("-").reverse().join("/") : ""));
  var tenChuan = hsTenChuan_(pl, date || hsNgay_(new Date()), title, ten, mime, "");
  var f = hsThuMuc_(pl).createFile(Utilities.newBlob(bytes, mime, tenChuan));
  f.setDescription(JSON.stringify({
    date: date, title: title, note: String(req.note || "").slice(0, 500), origName: ten,
    uploadedAt: new Date().toISOString(), uploader: nguoi, auto: nd ? nd.reason : ""
  }));
  return hsThongTin_(f, pl);
}

/** Sửa thông tin hồ sơ: tên, ngày, ghi chú; đổi nhà máy thì chuyển file sang thư mục kia. */
function hsSua_(req) {
  var f = hsFileCuaMinh_(req.id), m = hsMoTa_(f), m0 = JSON.parse(JSON.stringify(m));
  if (req.title != null) m.title = String(req.title).trim().slice(0, 200) || m.title || f.getName();
  if (req.note != null) m.note = String(req.note).slice(0, 500);
  if (req.date != null) m.date = /^\d{4}-\d{2}-\d{2}$/.test(req.date) ? req.date : "";
  var pl = hsNhaMayCua_(f);
  var cu = { pl: pl, date: m0.date, title: m0.title };
  if (req.plant && HS.NHA_MAY[req.plant] && req.plant !== pl) { f.moveTo(hsThuMuc_(req.plant)); pl = req.plant; m.auto = ""; }
  if (!m.origName) m.origName = f.getName();
  if (cu.pl !== pl || cu.date !== m.date || cu.title !== m.title || !hsDungQuyUoc_(f.getName(), pl))
    f.setName(hsTenChuan_(pl, m.date || hsNgay_(f.getDateCreated()), m.title || f.getName(), f.getName(), f.getMimeType(), f.getId()));
  f.setDescription(JSON.stringify(m));
  return hsThongTin_(f, pl);
}

function hsMoTa_(f) { try { return JSON.parse(f.getDescription() || "{}") || {}; } catch (e) { return {}; } }
function hsNgay_(d) { return Utilities.formatDate(d, "Asia/Ho_Chi_Minh", "yyyy-MM-dd"); }
function hsDungQuyUoc_(name, pl) { return new RegExp("^" + HS.MA_NM[pl] + "_\\d{2}-\\d{2}-\\d{4}_\\d{2,}_").test(String(name)); }

/** Tên hồ sơ → phần tên tệp: bỏ dấu, chỉ giữ chữ/số, nối bằng gạch ngang. */
function hsKhongDau_(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D")
    .replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, HS.TEN_TOI_DA).replace(/-+$/, "") || "Ho-so";
}

/** Tạo tên tệp theo quy ước; số thứ tự tăng dần trong cùng nhà máy + cùng ngày thử nghiệm. */
function hsTenChuan_(pl, date, title, tenCu, mime, boQuaId) {
  var duoi = (String(tenCu || "").match(/\.([A-Za-z0-9]{2,5})$/) || [])[1];
  if (!duoi) duoi = ({ "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif", "image/gif": "gif", "image/tiff": "tif" })[mime] || "bin";
  var dmy = String(date).split("-").reverse().join("-");            // yyyy-mm-dd → dd-mm-yyyy
  var dau = HS.MA_NM[pl] + "_" + dmy + "_", lonNhat = 0, it = hsThuMuc_(pl).getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (f.getId() === boQuaId || f.isTrashed()) continue;
    var n = f.getName();
    if (n.indexOf(dau) === 0) { var so = parseInt(n.slice(dau.length), 10); if (so > lonNhat) lonNhat = so; }
  }
  var stt = String(lonNhat + 1); while (stt.length < 2) stt = "0" + stt;
  // tên hồ sơ tự đặt ("Hồ sơ thử nghiệm Nhà máy … – dd/mm/yyyy") đã có nhà máy và ngày ở đầu tên tệp → rút gọn
  var t = String(title || "").replace(/^Hồ sơ thử nghiệm Nhà máy Ialy( mở rộng)?( – \d{2}\/\d{2}\/\d{4})?$/, "Hồ sơ thử nghiệm");
  return dau + stt + "_" + hsKhongDau_(t) + "." + duoi.toLowerCase();
}

function hsNhaMayCua_(f) {
  var ids = {}; Object.keys(HS.NHA_MAY).forEach(function (k) { ids[hsThuMuc_(k).getId()] = k; });
  var par = f.getParents(), pl = "";
  while (par.hasNext()) { var id = par.next().getId(); if (ids[id]) pl = ids[id]; }
  return pl;
}

/**
 * Quét chữ bằng OCR của Google Drive: tải nội dung lên dưới dạng Google Docs (Drive tự nhận dạng chữ),
 * đọc chữ ra rồi xóa ngay bản Google Docs tạm. Không tốn phí.
 */
function hsQuetChu_(bytes, mime) {
  var tok = ScriptApp.getOAuthToken(), b = "hs" + Utilities.getUuid().replace(/-/g, "");
  var meta = JSON.stringify({ name: "_ocr_tam", mimeType: "application/vnd.google-apps.document", parents: [hsGoc_().getId()] });
  var head = "--" + b + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + meta + "\r\n--" + b + "\r\nContent-Type: " + mime + "\r\n\r\n";
  var body = Utilities.newBlob(head).getBytes().concat(bytes).concat(Utilities.newBlob("\r\n--" + b + "--").getBytes());
  var res = UrlFetchApp.fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&ocrLanguage=vi&fields=id", {
    method: "post", contentType: "multipart/related; boundary=" + b, payload: body,
    headers: { Authorization: "Bearer " + tok }, muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) return "";
  var id = JSON.parse(res.getContentText()).id, text = "";
  try {
    var ex = UrlFetchApp.fetch("https://www.googleapis.com/drive/v3/files/" + id + "/export?mimeType=text/plain",
      { headers: { Authorization: "Bearer " + tok }, muteHttpExceptions: true });
    if (ex.getResponseCode() === 200) text = ex.getContentText("UTF-8");
  } finally {
    UrlFetchApp.fetch("https://www.googleapis.com/drive/v3/files/" + id, { method: "delete", headers: { Authorization: "Bearer " + tok }, muteHttpExceptions: true });
  }
  return text;
}

/** Chuẩn hóa để so số hiệu: bỏ dấu, khoảng trắng, ký tự lạ; O→0, I/L→1 (OCR hay đọc lẫn). */
function hsChuan_(s) {
  return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toUpperCase()
    .replace(/[^A-Z0-9]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
}

/**
 * Nhận diện nhà máy: so số hiệu dụng cụ trên web với chữ đọc được, nhà máy nào khớp nhiều hơn thì chọn.
 * Không khớp số hiệu nào thì dựa vào chữ "mở rộng" / đuôi "IMR".
 */
function hsNhanDien_(text, code) {
  if (!text || text.replace(/\s/g, "").length < 10)
    return { plant: "", reason: "Không đọc được chữ trong bản scan (ảnh mờ, nghiêng hoặc file PDF quá lớn). Hãy chọn nhà máy rồi tải lên lại." };
  var t = hsChuan_(text), dem = { ialy: 0, ialymr: 0 }, ds = [];
  try {
    var res = UrlFetchApp.fetch(HS.WEB_CHINH, { method: "post", contentType: "text/plain;charset=utf-8",
      payload: JSON.stringify({ action: "list", code: code }), muteHttpExceptions: true });
    ds = JSON.parse(res.getContentText() || "{}").items || [];
  } catch (e) { ds = []; }
  ds.forEach(function (it) {
    var sh = hsChuan_(it.serial);
    if (sh.length >= 5 && dem.hasOwnProperty(it.plant) && t.indexOf(sh) >= 0) dem[it.plant]++;
  });
  if (dem.ialy !== dem.ialymr) {
    var pl = dem.ialymr > dem.ialy ? "ialymr" : "ialy";
    return { plant: pl, reason: "Tự nhận diện: " + dem[pl] + " số hiệu khớp " + HS.NHA_MAY[pl] };
  }
  var tt = hsChuan_(text.replace(/\s+/g, " "));
  if (/M0R0NG/.test(tt) || /\d1MR/.test(t)) return { plant: "ialymr", reason: "Tự nhận diện: có chữ “mở rộng”/đuôi IMR → " + HS.NHA_MAY.ialymr };
  return { plant: "", reason: "Không nhận diện được nhà máy từ nội dung bản scan. Hãy chọn nhà máy rồi tải lên lại." };
}

function hsLay_(id) {
  var f = hsFileCuaMinh_(id);
  if (f.getSize() > 35 * 1024 * 1024) throw { code: "too_big", message: "File quá lớn để xem trên web." };
  var b = f.getBlob();
  return { id: f.getId(), name: f.getName(), mime: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) };
}

function hsXoa_(id) { hsFileCuaMinh_(id).setTrashed(true); }

/** Chỉ cho phép đọc/xóa file nằm trong 2 thư mục nhà máy của hệ thống. */
function hsFileCuaMinh_(id) {
  var f;
  try { f = DriveApp.getFileById(String(id || "")); } catch (e) { throw { code: "not_found", message: "Không tìm thấy file." }; }
  var ids = Object.keys(HS.NHA_MAY).map(function (pl) { return hsThuMuc_(pl).getId(); });
  var par = f.getParents(), ok = false;
  while (par.hasNext()) if (ids.indexOf(par.next().getId()) >= 0) ok = true;
  if (!ok || f.isTrashed()) throw { code: "not_found", message: "Không tìm thấy file." };
  return f;
}

function hsGoc_() {
  var sp = PropertiesService.getScriptProperties(), id = sp.getProperty("HS_GOC_ID");
  if (id) { try { var g = DriveApp.getFolderById(id); if (!g.isTrashed()) return g; } catch (e) {} }
  var it = DriveApp.getRootFolder().getFoldersByName(HS.THU_MUC_GOC);
  var goc = it.hasNext() ? it.next() : DriveApp.getRootFolder().createFolder(HS.THU_MUC_GOC);
  sp.setProperty("HS_GOC_ID", goc.getId());
  return goc;
}

function hsThuMuc_(pl) {
  var sp = PropertiesService.getScriptProperties(), key = "HS_" + pl.toUpperCase() + "_ID", id = sp.getProperty(key);
  if (id) { try { var d = DriveApp.getFolderById(id); if (!d.isTrashed()) return d; } catch (e) {} }
  var goc = hsGoc_(), it = goc.getFoldersByName(HS.NHA_MAY[pl]);
  var f = it.hasNext() ? it.next() : goc.createFolder(HS.NHA_MAY[pl]);
  sp.setProperty(key, f.getId());
  return f;
}

function hsOut_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
