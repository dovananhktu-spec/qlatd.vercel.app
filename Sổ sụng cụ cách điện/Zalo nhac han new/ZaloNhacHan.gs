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
 */

var ZN = {
  TZ: "Asia/Ho_Chi_Minh",
  NHAC_TRUOC_NGAY: 7,  // mức 1: còn ≤ 7 ngày thì nhắc nhóm phụ trách
  GIO_GUI: 7,          // gửi lúc 7:00 sáng mỗi ngày (giờ Việt Nam)
  GIO_KET_THUC: 21,    // nếu lượt 7:00 bị lỗi, thử lại mỗi 5 phút đến trước 21:00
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
 * Lịch "hằng ngày" của Google chạy lệch ngẫu nhiên trong khung 7:00–8:00, nên ở đây
 * dùng lịch 5 phút: đúng 7:00–7:05 sẽ gửi, mỗi ngày gửi 1 lượt duy nhất.
 * Mỗi dụng cụ chỉ được nhắc nhóm 1 lần và báo lãnh đạo 1 lần cho mỗi hạn.
 */
function caiDat() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "nhacHanHangNgay") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("nhacHanHangNgay").timeBased().everyMinutes(5).create();
  PropertiesService.getScriptProperties().deleteProperty("ZN_NGAY_DA_CHAY");
  Logger.log("Đã bật nhắc hạn lúc " + ZN.GIO_GUI + ":00 sáng mỗi ngày (giờ Việt Nam): nhóm khi còn ≤ " +
    ZN.NHAC_TRUOC_NGAY + " ngày, lãnh đạo khi quá hạn " + ZN.QUA_HAN_BAO_LANH_DAO + " ngày.");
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
function xemTruoc() { znChay_(false); }

/**
 * Hàm được lịch gọi mỗi 5 phút. Chỉ làm việc 1 lượt/ngày, từ 7:00.
 * Chạy tay hàm này thì gửi ngay (bỏ qua giờ), các dụng cụ đã nhắc sẽ không bị nhắc lại.
 */
function nhacHanHangNgay(e) {
  var tuLich = !!(e && e.triggerUid);
  if (tuLich) {
    var gio = +Utilities.formatDate(new Date(), ZN.TZ, "H");
    if (gio < ZN.GIO_GUI || gio >= ZN.GIO_KET_THUC) return;                 // chưa tới 7:00 hoặc đã tối
    var sp = PropertiesService.getScriptProperties();
    if (sp.getProperty("ZN_NGAY_DA_CHAY") === znHomNay_()) return;          // hôm nay đã chạy xong
    znChay_(true);
    sp.setProperty("ZN_NGAY_DA_CHAY", znHomNay_());                          // chỉ đánh dấu khi chạy thành công
    return;
  }
  znChay_(true);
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

function znChay_(guiThat) {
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
      if (con >= 1 && con <= ZN.NHAC_TRUOC_NGAY && !daGui[khoa + "|nhom"]) muc1.push(x);
      if (con <= -ZN.QUA_HAN_BAO_LANH_DAO && con >= -(ZN.QUA_HAN_BAO_LANH_DAO + ZN.BAO_TRE_TOI_DA) && !daGui[khoa + "|lanhdao"]) muc2.push(x);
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
    if (!muc1.length && !muc2.length) Logger.log("Hôm nay " + znFmt_(homNay) + " không có dụng cụ nào cần nhắc.");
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
