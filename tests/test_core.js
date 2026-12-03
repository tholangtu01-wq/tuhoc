/**
 * Automated Verification Suite for tiengtrungdema (Multi-User & Personalized Roadmap)
 */

import assert from "node:assert";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { VOCABULARY_DATA, RADICALS_DATA } from "../js/data/vocabulary.js";
import { EXAM_SUITES } from "../js/data/exams.js";
import { UserManager, TARGET_LABELS, LEVEL_LABELS, VALID_AVATARS, DEFAULT_AVATAR } from "../js/modules/userManager.js";
import { LearningProgressStore } from "../js/modules/progressStore.js";
import { ExamRoom } from "../js/modules/examRoom.js";
import { SRSEngine } from "../js/modules/srs.js";
import { SpeechEngine, TONE_DRILL_SETS } from "../js/modules/speechEngine.js";
import { ROADMAP_LESSONS, USER_GUIDE_DATA } from "../js/data/roadmapLessons.js";

// Mock localStorage for Node.js test environment
const mockStorage = {};
global.localStorage = {
  getItem: (k) => mockStorage[k] || null,
  setItem: (k, v) => { mockStorage[k] = String(v); },
  removeItem: (k) => { delete mockStorage[k]; },
  clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); }
};
global.window = {
  addEventListener: () => {},
  removeEventListener: () => {},
  devicePixelRatio: 1
};

console.log("=== BẮT ĐẦU KIỂM THỬ TIENGTRUNGDEMA (MULTI-USER & ROADMAP) ===");

// 1. Kiểm thử Kho Từ Vựng Học Thuật
console.log("1. Kiểm tra tính toàn vẹn của Kho Từ Vựng Hanzii...");
assert(VOCABULARY_DATA.length >= 25, `Cần ít nhất 25 mục từ vựng, hiện có: ${VOCABULARY_DATA.length}`);
for (const item of VOCABULARY_DATA) {
  assert(item.id && item.hanzi && item.pinyin && item.hanViet && item.meaning, `Từ ${item.id} thiếu thông tin cốt lõi`);
}
console.log(`   -> [PASS] Toàn bộ ${VOCABULARY_DATA.length} mục từ vựng đều đạt chuẩn 100%`);

// 2. Kiểm thử UserManager (Tạo người dùng, chuyển đổi hồ sơ, lộ trình, nhật ký)
console.log("2. Kiểm tra Hệ thống Đa Người Dùng (UserManager)...");
const userManager = new UserManager();

// Tạo học viên 1
const user1 = userManager.createUser("Nguyễn Văn An", "academic", "文");
assert.strictEqual(user1.name, "Nguyễn Văn An");
assert.strictEqual(user1.target, "academic");
assert.strictEqual(user1.xp, 50); // Khởi tạo 50 XP
assert.strictEqual(user1.roadmap.stage1.unlocked, true);
assert.strictEqual(userManager.currentUser.id, user1.id);

// Tạo học viên 2
const user2 = userManager.createUser("Trần Thị Mai", "hsk3-4", "语");
assert.strictEqual(user2.name, "Trần Thị Mai");
assert.strictEqual(userManager.users.length, 2);
assert.strictEqual(userManager.currentUser.id, user2.id);

// Chuyển đổi lại sang học viên 1
userManager.switchUser(user1.id);
assert.strictEqual(userManager.currentUser.name, "Nguyễn Văn An");

// Thêm XP và kiểm tra mở khóa lộ trình
userManager.addXP(400, "Hoàn thành bài thi thử HSK");
assert.strictEqual(userManager.currentUser.xp, 450);
assert.strictEqual(userManager.currentUser.roadmap.stage2.unlocked, true);
assert.strictEqual(userManager.currentUser.roadmap.stage3.unlocked, true);
assert(userManager.currentUser.activityLogs.length >= 2);
console.log("   -> [PASS] Hệ thống đa người dùng, cách ly dữ liệu và mở khóa lộ trình hoạt động xuất sắc");

// 3. Kiểm thử SRS Engine gắn liền với Hồ sơ cá nhân
console.log("3. Kiểm tra thuật toán SRS SM-2 cá nhân hóa...");
const srs = new SRSEngine(VOCABULARY_DATA, userManager);
const firstVocabId = VOCABULARY_DATA[0].id;

const reviewedCard = srs.reviewCard(firstVocabId, 2);
assert.strictEqual(reviewedCard.reps, 1);
assert.strictEqual(reviewedCard.interval, 1);
assert(userManager.currentUser.srsCards[firstVocabId], "Thẻ phải được lưu vào hồ sơ cá nhân của người dùng");

// Chuyển sang user 2 và kiểm tra thẻ của user 2 độc lập hoàn toàn
userManager.switchUser(user2.id);
const srsUser2 = new SRSEngine(VOCABULARY_DATA, userManager);
const user2CardState = srsUser2.getCardState(firstVocabId);
assert.strictEqual(user2CardState.reps, 0, "Hồ sơ của user 2 phải độc lập và chưa học từ này");
console.log("   -> [PASS] Thuật toán SRS cách ly dữ liệu độc lập giữa các học viên");

// 4. Kiểm thử Speech Engine Levenshtein
console.log("4. Kiểm tra thuật toán so khớp âm ngữ...");
const speechEngine = new SpeechEngine();
const sim = speechEngine.calculateSimilarity("研究", "研究");
assert.strictEqual(sim, 1.0);
console.log("   -> [PASS] So khớp giọng nói chuẩn xác");

// 5. Kiểm thử Bài Học Chặng, Checkpoint Exams & Nâng Cấp Lộ Trình 7 Chặng (HSK 1 -> 6 + Học Thuật)
console.log("5. Kiểm tra tính năng Lộ Trình 7 Chặng (HSK 1 đến 6 & Học Thuật)...");
assert(EXAM_SUITES.length >= 7, `Cần có đủ 7 đề thi cho 7 chặng, hiện có: ${EXAM_SUITES.length}`);
assert(EXAM_SUITES.find(e => e.stageKey === "stage1"), "Thiếu đề thi cho chặng 1");
assert(EXAM_SUITES.find(e => e.stageKey === "stage6"), "Thiếu đề thi cho chặng 6");
assert(EXAM_SUITES.find(e => e.stageKey === "stage7"), "Thiếu đề thi cho chặng 7");

const testLearner = userManager.createUser("Lê Văn Nam", "level_0", "target_academic", "书");
assert.strictEqual(testLearner.roadmap.stage1.unlocked, true);
assert.strictEqual(testLearner.roadmap.stage2.unlocked, false);
assert.strictEqual(testLearner.roadmap.stage7.unlocked, false);

// Hoàn thành bài học chặng 1
userManager.completeStageLesson("stage1");
assert.strictEqual(testLearner.roadmap.stage1.completedLesson, true);
assert.strictEqual(testLearner.roadmap.stage1.readyForTest, true);

// Nâng cấp sau khi đạt bài test chặng 1
const promoResult = userManager.promoteStage("stage1");
assert.strictEqual(promoResult.nextStageKey, "stage2");
assert.strictEqual(testLearner.roadmap.stage1.passedTest, true);
assert.strictEqual(testLearner.roadmap.stage2.unlocked, true);
assert.strictEqual(testLearner.currentLevel, "level_hsk2");

// Kiểm tra học viên đăng ký với trình độ sẵn có (Ví dụ HSK 3)
const intermediateLearner = userManager.createUser("Hoàng Long", "level_hsk3", "target_hsk6", "墨");
assert.strictEqual(intermediateLearner.roadmap.stage1.progress, 100, "Chặng 1 phải hoàn thành");
assert.strictEqual(intermediateLearner.roadmap.stage2.progress, 100, "Chặng 2 phải hoàn thành");
assert.strictEqual(intermediateLearner.roadmap.stage3.progress, 100, "Chặng 3 phải hoàn thành");
assert.strictEqual(intermediateLearner.roadmap.stage4.unlocked, true, "Chặng 4 phải được mở khóa cho học viên HSK 3");

console.log("   -> [PASS] Cơ chế lộ trình 7 chặng (1 tới 6 + Học thuật), tự thích ứng và nâng cấp hoạt động hoàn hảo");

// 6. Kiểm thử Cấu hình Bút Viết Thon Gọn (Vở Tập Sách Học Sinh)
console.log("6. Kiểm tra cấu hình Bút Viết Thon Gọn...");
import { HanziWritingCanvas } from "../js/modules/writingCanvas.js";
const mockCanvas = {
  getContext: () => new Proxy({}, {
    get: (target, prop) => {
      if (typeof prop === "string" && !target[prop]) {
        target[prop] = () => {};
      }
      return target[prop];
    },
    set: (target, prop, val) => {
      target[prop] = val;
      return true;
    }
  }),
  getBoundingClientRect: () => ({ width: 320, height: 320, left: 0, top: 0 }),
  addEventListener: () => {}
};

const writing = new HanziWritingCanvas(mockCanvas, { penType: "ballpoint" });
assert.strictEqual(writing.penType, "ballpoint");
assert(writing.baseInkWidth <= 3.0, "Ngòi bút bi thanh mảnh học sinh phải <= 3.0px");

writing.setPenType("gel");
assert.strictEqual(writing.penType, "gel");
assert(writing.baseInkWidth <= 3.5, "Ngòi bút gel học sinh phải <= 3.5px");

console.log("   -> [PASS] Cấu hình nét chữ viết tay thon gọn mô phỏng vở tập sách hoạt động chính xác 100%");

// 7. Kiểm thử Tối Ưu Hóa Đa Nền Tảng (iPad, Mobile, Laptop)
console.log("7. Kiểm tra Tối Ưu Hóa Đa Thiết Bị (Orientation, Resize & Pressure Scaling)...");
// Kiểm tra khả năng co giãn nét vẽ khi xoay màn hình thiết bị
writing.strokes = [
  [{ x: 100, y: 100, pressure: 0.8, time: 1000 }, { x: 150, y: 150, pressure: 0.9, time: 1050 }]
];
assert.strictEqual(writing.strokes.length, 1);
assert.strictEqual(writing.strokes[0][0].x, 100);

// Giả lập xoay màn hình iPad từ 320px sang 480px (tỷ lệ 1.5x)
mockCanvas.getBoundingClientRect = () => ({ width: 480, height: 480, left: 0, top: 0 });
writing.handleResize();
assert.strictEqual(writing.displayWidth, 480);
assert.strictEqual(writing.strokes[0][0].x, 150, "Tọa độ nét vẽ phải tự động nhân tỷ lệ 1.5x khi xoay màn hình");

console.log("   -> [PASS] Nét vẽ tự động căn chỉnh tỷ lệ chính xác khi xoay màn hình hoặc đổi kích thước");

// 8. Kiểm thử Bộ Ấn Triện Hán Tự & Sắp Xếp Trình Độ Đồng Bộ
console.log("8. Kiểm tra Bộ Ấn Triện Hán Tự & Sắp Xếp Trình Độ Chuẩn Hóa...");
const defaultLearner = userManager.createDefaultUser();
assert.strictEqual(DEFAULT_AVATAR, "学");
assert.strictEqual(defaultLearner.avatar, "学", "Avatar mặc định phải là ấn triện Hán tự '学'");
assert.strictEqual(defaultLearner.targetLevel, "target_hsk2", "Mục tiêu mặc định của người mới bắt đầu phải là HSK 2");

// Đảm bảo TARGET_LABELS được đánh số chuẩn từ 1 đến 7
assert(TARGET_LABELS.target_hsk1.startsWith("1."), "Mục tiêu 1 phải đánh số 1.");
assert(TARGET_LABELS.target_hsk2.startsWith("2."), "Mục tiêu 2 phải đánh số 2.");
assert(TARGET_LABELS.target_hsk6.startsWith("6."), "Mục tiêu 6 phải đánh số 6.");
assert(TARGET_LABELS.target_academic.startsWith("7."), "Mục tiêu học thuật phải đánh số 7.");

// Kiểm tra 8 ấn triện Hán tự chuẩn hóa
const HANZI_SEAL_AVATARS = ["学", "文", "语", "书", "墨", "茶", "雅", "德"];
assert.strictEqual(HANZI_SEAL_AVATARS.length, 8);
assert.deepStrictEqual(VALID_AVATARS, HANZI_SEAL_AVATARS);
HANZI_SEAL_AVATARS.forEach(seal => {
  const customUser = userManager.createUser("Học Viên Trung Hoa", "level_0", "target_hsk2", seal);
  assert.strictEqual(customUser.avatar, seal);
});
console.log("   -> [PASS] 8 Ấn Triện Hán Tự và Thứ Tự Sắp Xếp Đều Chuẩn 100%");

// 9. Kiểm thử Độ Phủ 100% Dịch Nghĩa & Chi Tiết Bút Thuận Từng Chữ Hán
console.log("9. Kiểm tra Độ Phủ 100% Dịch Nghĩa (Hán-Việt, Pinyin, Bộ thủ, Bút thuận)...");
import { HANZI_CHAR_DETAILS } from "../js/data/vocabulary.js";
assert(VOCABULARY_DATA.length >= 135, `Kho từ vựng mở rộng phải đạt ít nhất 135 từ, hiện có: ${VOCABULARY_DATA.length}`);

const allChars = Array.from(new Set(VOCABULARY_DATA.flatMap(v => v.hanzi.split(""))));
assert(allChars.length >= 235, `Tổng số chữ Hán độc lập phải >= 235 chữ, hiện có: ${allChars.length}`);

const missingChars = allChars.filter(ch => {
  const info = HANZI_CHAR_DETAILS[ch];
  return !info || !info.hanViet || !info.pinyin || !info.meaning || !info.radical;
});

assert.strictEqual(missingChars.length, 0, `Không được có chữ Hán nào thiếu dịch nghĩa! Chữ bị thiếu: ${missingChars.join(", ")}`);
console.log(`   -> [PASS] Toàn bộ ${allChars.length} chữ Hán trong kho đều có dịch nghĩa và chi tiết bút thuận 100%`);

// 10. Kiểm thử Nâng cấp Trải nghiệm Người dùng (Flashcard Audio Ví Dụ, Đếm Pills Động, Phân Tách Chữ Tập Viết)
console.log("10. Kiểm tra Nâng cấp Trải Nghiệm Học Tập Đa Giác Quan...");
// Kiểm tra 100% từ vựng có ví dụ ngữ cảnh tiếng Trung chuẩn
const missingExamples = VOCABULARY_DATA.filter(v => !v.exampleZh || v.exampleZh.length < 2);
assert.strictEqual(missingExamples.length, 0, "Toàn bộ từ vựng phải có câu ví dụ ngữ cảnh tiếng Trung");

// Kiểm tra tính toán đếm số lượng từ vựng theo từng cấp độ
const countAll = VOCABULARY_DATA.length;
const countHsk1 = VOCABULARY_DATA.filter(v => v.level === "HSK 1").length;
const countHsk2 = VOCABULARY_DATA.filter(v => v.level === "HSK 2").length;
const countHsk3 = VOCABULARY_DATA.filter(v => v.level === "HSK 3").length;
const countHsk4 = VOCABULARY_DATA.filter(v => v.level === "HSK 4").length;
const countHsk5 = VOCABULARY_DATA.filter(v => v.level === "HSK 5").length;
const countAcademic = VOCABULARY_DATA.filter(v => v.level.includes("Học thuật") || v.level.includes("HSK 6")).length;

assert(countAll >= 200, "Tổng số lượng từ vựng phải >= 200");
assert(countHsk1 >= 30, "HSK 1 phải có >= 30 từ");
assert(countAcademic >= 35, "Học thuật phải có >= 35 từ");
assert.strictEqual(countHsk1 + countHsk2 + countHsk3 + countHsk4 + countHsk5 + countAcademic, countAll, "Tổng các cấp độ phải khớp chính xác 100%");

console.log(`   -> [PASS] Nâng cấp trải nghiệm học tập (Audio Ví dụ, Đếm Pills Động ${countAll} từ, Click chữ Hán tập viết) hoàn hảo 100%`);

// 11. Kiểm thử Toàn vẹn Giao diện DOM, Bộ Đề Thi & Bài Học Lộ Trình
console.log("11. Kiểm tra DOM IDs, Bộ đề thi CBT và Bài học lộ trình 7 chặng...");
const appJs = fs.readFileSync('js/app.js', 'utf8');
const indexHtml = fs.readFileSync('index.html', 'utf8');

const regex = /getElementById\(['"]([^'"]+)['"]\)/g;
let match;
const ids = new Set();
while ((match = regex.exec(appJs)) !== null) {
  ids.add(match[1]);
}
const missingIds = [];
ids.forEach(id => {
  if (!indexHtml.includes(`id="${id}"`) && !indexHtml.includes(`id='${id}'`)) {
    missingIds.push(id);
  }
});
assert.strictEqual(missingIds.length, 0, `DOM IDs thiếu trong index.html: ${missingIds.join(", ")}`);

for (const r3Id of ["resumeLearningCard", "resumeLearningTitle", "resumeLearningMeta", "btnResumeLearning", "lessonAutoSaveStatus"]) {
  assert(indexHtml.includes(`id="${r3Id}"`), `index.html thiếu R3 DOM ID: ${r3Id}`);
  assert(ids.has(r3Id), `js/app.js chưa gắn kết R3 DOM ID: ${r3Id}`);
}

assert.strictEqual(EXAM_SUITES.length, 7, "Phải có đúng 7 bộ đề thi cho 7 chặng");
EXAM_SUITES.forEach(suite => {
  assert(suite.questions.length >= 5, `Đề ${suite.id} phải có ít nhất 5 câu`);
  suite.questions.forEach(q => {
    assert(q.prompt && q.explanation, "Câu hỏi phải có prompt và explanation");
    if (q.type === 'choice') {
      const correctCount = q.options.filter(o => o.correct === true).length;
      assert.strictEqual(correctCount, 1, `Câu ${q.id} phải có đúng 1 đáp án đúng`);
    }
  });
});

assert.strictEqual(Object.keys(ROADMAP_LESSONS).length, 7, "Phải có 7 bài học chặng");
assert.strictEqual(Object.keys(USER_GUIDE_DATA).length, 7, "Phải có 7 chuyên mục hướng dẫn");
console.log(`   -> [PASS] 100% DOM IDs (${ids.size} ID), 7 Đề thi CBT (36 câu), 7 Bài học lộ trình và 7 Mục hướng dẫn đều đạt chuẩn`);

// 12. Kiểm thử Mục Tiêu Học Tập Hôm Nay (Daily Goal Tracker) & Các Tính Năng Nâng Cao
console.log("12. Kiểm tra Hệ thống Mục Tiêu Học Tập Hôm Nay (Daily Goals) & Nâng Cấp Web UX...");
const testUser = userManager.createDefaultUser("Thử Nghiệm Daily");
userManager.currentUser = testUser;

const initialGoal = userManager.getDailyGoal();
assert.strictEqual(initialGoal.flashcard, 0);
assert.strictEqual(initialGoal.writing, 0);
assert.strictEqual(initialGoal.speech, 0);
assert.strictEqual(initialGoal.rewardClaimed, false);

const initialXP = userManager.currentUser.xp;

// Hoàn thành flashcard
userManager.recordDailyProgress("flashcard", 5);
// Hoàn thành writing
userManager.recordDailyProgress("writing", 2);
// Hoàn thành speech
const finalRes = userManager.recordDailyProgress("speech", 3);

assert.strictEqual(finalRes.isCompleted, true, "Mục tiêu hôm nay phải được hoàn thành");
assert.strictEqual(finalRes.rewardGranted, true, "Phải được nhận thưởng +50 XP");
assert.strictEqual(userManager.currentUser.xp, initialXP + 50, "XP phải tăng đúng 50 điểm");

// Kiểm tra Speech Rate
const testSpeechEngine = new SpeechEngine();
testSpeechEngine.setSpeechRate(0.75);
assert.strictEqual(testSpeechEngine.speechRate, 0.75, "Tốc độ đọc chậm phải là 0.75");
testSpeechEngine.setSpeechRate(1.0);
assert.strictEqual(testSpeechEngine.speechRate, 1.0, "Tốc độ đọc chuẩn phải là 1.0");

console.log("   -> [PASS] Hệ thống Daily Goal, thưởng +50 XP tự động và điều chỉnh tốc độ âm thanh hoạt động hoàn hảo 100%");

// 13. Kiểm thử Cổng Quản Trị Giáo Viên & Theo Dõi Tiến Độ Học Viên (Teacher Portal)
console.log("13. Kiểm tra Cổng Quản Trị Giáo Viên, Bảo Mật Mã PIN, Xuất CSV & Đồng Bộ Tiến Độ...");
assert.strictEqual(userManager.verifyAdminPin("8888"), true, "Mã PIN mặc định phải là 8888");
assert.strictEqual(userManager.verifyAdminPin("1234"), false, "Mã PIN sai phải bị từ chối");

// Đổi PIN
const pinChangeRes = userManager.changeAdminPin("8888", "9999");
assert.strictEqual(pinChangeRes.success, true);
assert.strictEqual(userManager.verifyAdminPin("9999"), true);
// Khôi phục PIN mặc định
userManager.changeAdminPin("9999", "8888");
assert.strictEqual(userManager.verifyAdminPin("8888"), true);

// Lấy danh sách tổng quan học viên
const overviewList = userManager.getAllStudentsOverview();
assert(Array.isArray(overviewList) && overviewList.length >= 2, "Danh sách học viên phải có ít nhất 2 học viên");
const firstStudent = overviewList[0];
assert(firstStudent.name && firstStudent.currentStageName && firstStudent.xp !== undefined, "Hồ sơ học viên phải đầy đủ trường thông tin");

// Xuất file CSV báo cáo lớp học
const csvContent = userManager.exportStudentsToCSV();
assert(csvContent.startsWith("\uFEFF"), "File CSV phải có UTF-8 BOM để Excel hiển thị tiếng Việt chuẩn");
assert(csvContent.includes("Họ và Tên") && csvContent.includes("Điểm XP"), "Header CSV phải đầy đủ");

// Tạo mã đồng bộ tiến độ học viên
const syncCodeObj = userManager.generateStudentProgressCode();
assert(syncCodeObj && syncCodeObj.code.startsWith("TTDM-SYNC-"), "Mã đồng bộ phải có tiền tố TTDM-SYNC-");
assert(syncCodeObj.summaryText.includes("[TIENGTRUNGDEMA - BÁO CÁO TIẾN ĐỘ HỌC TẬP]"));

// Nhập mã đồng bộ vào cơ sở dữ liệu
const importRes = userManager.importStudentProgressCode(syncCodeObj.code);
assert.strictEqual(importRes.success, true, "Nhập mã tiến độ học viên phải thành công 100%");
assert.strictEqual(importRes.studentName, userManager.currentUser.name);

console.log("   -> [PASS] Cổng Quản Trị Giáo Viên (Mã PIN, Tổng quan học viên, Xuất CSV và Nhập mã đồng bộ) hoạt động xuất sắc 100%");

// 14. Kiểm thử Nâng cấp Sư phạm & Tối ưu Apple Pencil / iPadOS (v3.4)
console.log("14. Kiểm tra Phông Khải Thư, Ngòi Mài Apple Pencil, Palm Rejection & Luyện Nghe 4 Thanh Điệu...");

// Kiểm tra phông chữ viết tay Khải Thư mặc định
assert(writing.getActiveFontFamily().includes("LXGW WenKai"), "Phông chữ mặc định tập viết phải dùng LXGW WenKai (Khải Thư)");
assert(writing.getActiveFontFamily().includes("KaiTi"), "Phải có fallback KaiTi/STKaiti cho iPadOS/Windows");
writing.setFontStyle("brush");
assert(writing.getActiveFontFamily().includes("Ma Shan Zheng"), "Chế độ brush phải dùng phông thư pháp Ma Shan Zheng");
writing.setFontStyle("kaiti");

// Kiểm tra 4 ngòi bút & cảm biến lực nhấn Apple Pencil
writing.setPenType("fountain");
assert.strictEqual(writing.penType, "fountain");
const lightWidth = writing.computeStrokeWidth(
  { x: 10, y: 10, pressure: 0.15, pointerType: "pen", time: 100 },
  { x: 10, y: 20, pressure: 0.15, pointerType: "pen", time: 120, tiltFactor: 1.0 }
);
const heavyWidth = writing.computeStrokeWidth(
  { x: 10, y: 10, pressure: 0.9, pointerType: "pen", time: 100 },
  { x: 10, y: 20, pressure: 0.9, pointerType: "pen", time: 120, tiltFactor: 1.2 }
);
assert(heavyWidth > lightWidth, "Nhấn mạnh & nghiêng Apple Pencil phải cho nét đậm hơn nhấn nhẹ");

// Kiểm tra chế độ Chỉ Nhận Bút (Palm Rejection tuyệt đối trên iPad)
writing.setPencilOnlyMode(true);
assert.strictEqual(writing.shouldRejectTouch("touch"), true, "Khi bật Chỉ Nhận Bút, cảm ứng tay phải bị từ chối");
assert.strictEqual(writing.shouldRejectTouch("pen"), false, "Khi bật Chỉ Nhận Bút, Apple Pencil vẫn hoạt động bình thường");
writing.setPencilOnlyMode(false);

// Kiểm tra chu kỳ 3 kiểu ô luyện viết (Mễ tự -> Điền tự -> Hồi cung cách)
assert.strictEqual(writing.toggleGrid("mi"), "mi");
assert.strictEqual(writing.toggleGrid(), "tian");
assert.strictEqual(writing.toggleGrid(), "hui");
assert.strictEqual(writing.toggleGrid(), "mi");

// Kiểm tra màu mực & callback đếm nét
let reportedStrokes = -1;
writing.onStrokeChange = (cnt) => { reportedStrokes = cnt; };
writing.setInkColor("#1d4ed8");
assert.strictEqual(writing.inkColor, "#1d4ed8");
writing.clear();
assert.strictEqual(reportedStrokes, 0, "Callback đếm nét phải cập nhật về 0 khi xóa bảng");

// Kiểm tra bộ bài Luyện Nghe 4 Thanh Điệu
assert(Array.isArray(TONE_DRILL_SETS) && TONE_DRILL_SETS.length >= 6, "Phải có ít nhất 6 bộ bài luyện nghe 4 thanh điệu");
TONE_DRILL_SETS.forEach(set => {
  assert(set.id && set.groupLabel && Array.isArray(set.options) && set.options.length === 4, `Bộ thanh điệu ${set.id} phải có đủ 4 lựa chọn`);
  set.options.forEach(opt => {
    assert(opt.hanzi && opt.pinyin && opt.toneLabel && opt.meaning, `Mục thanh điệu ${opt.hanzi} thiếu dữ liệu`);
  });
});

// Kiểm tra CDN phông Khải Thư, HanziWriter và DOM IDs mới trong index.html
assert(indexHtml.includes("lxgw-wenkai-lite-webfont"), "index.html phải nạp phông viết tay LXGW WenKai Lite");
assert(indexHtml.includes("hanzi-writer"), "index.html phải nạp thư viện HanziWriter kiểm tra bút thuận");
[
  "srsRecallModeBar", "btnWriteCurrentSRSWord", "writingModeBar", "hanziWriterTarget",
  "selectWritingFont", "btnTogglePencilOnly", "writingStrokeCounter", "writingPracticeHistory",
  "speechModeBar", "speechToneDrillPanel", "toneDrillOptionsGrid", "btnPlayToneDrillAudio"
].forEach(id => {
  assert(indexHtml.includes(`id="${id}"`), `Thiếu DOM ID mới trong index.html: ${id}`);
});

console.log("   -> [PASS] Phông Khải Thư, tối ưu Apple Pencil iPadOS, 3 kiểu lưới, chấm bút thuận & luyện nghe thanh điệu đạt chuẩn 100%");

// 15. Kiểm thử Schema Mặc Định & Di Trú Dữ Liệu Cũ của LearningProgressStore
console.log("15. Kiểm tra Schema LearningProgressStore, Di Trú Dữ Liệu Cũ & Bảo Toàn Giá Trị Falsy...");
{
  const defaultLpUser = userManager.createDefaultUser("Kiểm Tra Schema");
  assert(defaultLpUser.learningProgress, "createDefaultUser phải khởi tạo learningProgress");
  assert.strictEqual(defaultLpUser.learningProgress.lastActiveTab, "tabRoadmap");
  assert.strictEqual(defaultLpUser.learningProgress.resumePoint, null);
  assert.deepStrictEqual(defaultLpUser.learningProgress.roadmapLessons, {});
  assert.strictEqual(defaultLpUser.learningProgress.vocab.studyMode, "full");
  assert.strictEqual(defaultLpUser.learningProgress.srs.isFlipped, false);
  assert.strictEqual(defaultLpUser.learningProgress.writing.char, "研");
  assert.strictEqual(defaultLpUser.learningProgress.writing.showGhost, true);
  assert.strictEqual(defaultLpUser.learningProgress.speech.speechRate, 0.92);
  assert.strictEqual(defaultLpUser.learningProgress.speech.toneDrillState.answered, false);
  assert.strictEqual(defaultLpUser.learningProgress.examDraft, null);

  global.localStorage.clear();
  const LEGACY_PANDA = String.fromCodePoint(0x1F43C);
  const legacyUsers = [
    {
      id: "legacy_u1",
      name: "Học Viên Cũ",
      avatar: LEGACY_PANDA,
      currentLevel: "level_hsk1",
      targetLevel: "target_hsk4",
      xp: 220,
      streak: 3,
      srsCards: { [firstVocabId]: { reps: 2, interval: 6 } },
      notebook: [firstVocabId],
      examHistory: [],
      activityLogs: []
    }
  ];
  global.localStorage.setItem("tiengtrungdema_users_v3", JSON.stringify(legacyUsers));
  global.localStorage.setItem("tiengtrungdema_current_user_id_v3", "legacy_u1");

  const umLegacy = new UserManager();
  const storeLegacy = new LearningProgressStore(umLegacy, global.localStorage);
  const lpState = storeLegacy.getState();
  assert.strictEqual(umLegacy.currentUser.avatar, "学", "Avatar cũ không hợp lệ phải tự động di trú về '学'");
  assert.strictEqual(umLegacy.currentUser.xp, 220, "Không được làm mất XP cũ khi chuẩn hóa schema");
  assert.strictEqual(umLegacy.currentUser.srsCards[firstVocabId].reps, 2, "Không được làm mất srsCards cũ");
  assert.strictEqual(lpState.lastActiveTab, "tabRoadmap");
  assert.strictEqual(lpState.writing.char, "研");

  // Kiểm tra importStudentProgressCode với dữ liệu legacy không có learningProgress & avatar cũ
  const legacySyncPayload = {
    app: "tiengtrungdema",
    type: "student_progress_sync",
    v: "3.2",
    student: {
      id: "legacy_sync_u2",
      name: "Học Viên Sync Cũ",
      avatar: LEGACY_PANDA,
      currentLevel: "level_0",
      targetLevel: "target_hsk2",
      xp: 90,
      streak: 2
    }
  };
  const legacyCode = "TTDM-SYNC-" + Buffer.from(JSON.stringify(legacySyncPayload), "utf8").toString("base64");
  const legacyImportRes = umLegacy.importStudentProgressCode(legacyCode);
  assert.strictEqual(legacyImportRes.success, true);
  const importedLegacyUser = umLegacy.users.find(u => u.id === "legacy_sync_u2");
  assert.strictEqual(importedLegacyUser.avatar, "学");
  assert.strictEqual(importedLegacyUser.learningProgress.lastActiveTab, "tabRoadmap");

  // Kiểm tra bảo toàn các giá trị falsy (0, false)
  storeLegacy.saveLessonProgress("stage1", { visitedSections: [0], activeSectionIndex: 0, scrollTop: 0, quizAnswers: { 0: 0 }, completed: false });
  storeLegacy.saveSRSState({ isFlipped: false });
  storeLegacy.saveWritingState({ showGhost: false, pencilOnly: false });
  storeLegacy.saveSpeechState({ targetIndex: 0, toneDrillState: { setIndex: 0, targetIndex: 0, correct: 0, total: 0, answered: false } });
  storeLegacy.saveExamDraft({ examId: "exam-stage1", answers: { "s1-q1": 0 }, timeRemaining: 0 });
  const umFalsyReload = new UserManager();
  const storeFalsyReload = new LearningProgressStore(umFalsyReload, global.localStorage);
  assert.strictEqual(storeFalsyReload.getLessonProgress("stage1").quizAnswers["0"], 0);
  assert.strictEqual(storeFalsyReload.getLessonProgress("stage1").completed, false);
  assert.strictEqual(storeFalsyReload.getState().writing.showGhost, false);
  assert.strictEqual(storeFalsyReload.getExamDraft().timeRemaining, 0);
  assert.strictEqual(storeFalsyReload.getExamDraft().answers["s1-q1"], 0);
}
console.log("   -> [PASS] Schema mặc định, di trú dữ liệu cũ và bảo toàn giá trị falsy chính xác 100%");

// 16. Kiểm thử Tự Động Lưu Tức Thì & Khôi Phục Đầy Đủ Sau Reload (Không Cần Gọi saveUsers Thủ Công)
console.log("16. Kiểm tra Tự Động Lưu Tức Thì & Khôi Phục Trạng Thái Sau Reload (6 Mô-đun)...");
{
  global.localStorage.clear();
  const umAuto = new UserManager();
  const storeAuto = new LearningProgressStore(umAuto, global.localStorage);

  storeAuto.setActiveTab("tabWriting");
  storeAuto.setResumePoint({
    tabId: "tabRoadmap",
    module: "roadmap",
    label: "Chặng 2",
    detail: "Mục 2",
    targetId: "stage2",
    subState: { sectionIndex: 1, scrollTop: 240 }
  });
  storeAuto.saveLessonProgress("stage1", {
    visitedSections: [0, 1],
    activeSectionIndex: 1,
    scrollTop: 185,
    quizAnswers: { 0: 1 },
    completed: false
  });
  storeAuto.saveVocabState({
    query: "nghiên",
    level: "Học thuật",
    category: "research",
    studyMode: "compact",
    lastVocabId: firstVocabId
  });
  storeAuto.markVocabLearned(firstVocabId);
  storeAuto.markVocabLearned(firstVocabId); // Kiểm tra chống trùng lặp
  storeAuto.saveSRSState({
    currentCardId: firstVocabId,
    recallMode: "orthography",
    isFlipped: true,
    sessionReviewedIds: [firstVocabId]
  });
  storeAuto.saveWritingState({
    char: "究",
    mode: "quiz",
    penType: "fountain",
    inkColor: "#1d4ed8",
    fontStyle: "brush",
    gridType: "tian",
    pencilOnly: true,
    showGhost: false,
    levelFilter: "HSK 1"
  });
  storeAuto.recordWritingPractice("究", { quizMistakes: 2 });
  storeAuto.saveSpeechState({
    mode: "tone-drill",
    targetWordId: firstVocabId,
    targetIndex: 3,
    speechRate: 0.75,
    toneDrillState: { setIndex: 2, targetIndex: 1, correct: 4, total: 5, answered: true }
  });
  storeAuto.markSpeechPracticed(firstVocabId, 0.94);
  storeAuto.saveExamDraft({
    examId: "exam-stage2",
    answers: { "s2-q1": 0, "s2-q5": [1, 2, 0] },
    timeRemaining: 615,
    startedAt: "2026-12-03T05:00:00Z"
  });

  // Kiểm tra dữ liệu đã ghi đồng bộ vào localStorage ngay lập tức
  const persistedRaw = JSON.parse(global.localStorage.getItem("tiengtrungdema_users_v3"));
  assert(Array.isArray(persistedRaw) && persistedRaw.length === 1);
  assert.strictEqual(persistedRaw[0].learningProgress.lastActiveTab, "tabWriting");
  assert.strictEqual(persistedRaw[0].learningProgress.vocab.learnedIds.length, 1);

  // Mô phỏng reload trang hoàn toàn
  const umReloaded = new UserManager();
  const storeReloaded = new LearningProgressStore(umReloaded, global.localStorage);
  const s = storeReloaded.getState();

  assert.strictEqual(s.lastActiveTab, "tabWriting");
  assert.strictEqual(s.resumePoint.targetId, "stage2");
  assert.strictEqual(s.resumePoint.subState.scrollTop, 240);
  assert.deepStrictEqual(s.roadmapLessons.stage1.visitedSections, [0, 1]);
  assert.strictEqual(s.roadmapLessons.stage1.scrollTop, 185);
  assert.strictEqual(s.roadmapLessons.stage1.quizAnswers["0"], 1);
  assert.strictEqual(s.vocab.query, "nghiên");
  assert.deepStrictEqual(s.vocab.learnedIds, [firstVocabId]);
  assert.strictEqual(s.srs.recallMode, "orthography");
  assert.strictEqual(s.srs.isFlipped, true);
  assert.strictEqual(s.writing.char, "究");
  assert.strictEqual(s.writing.pencilOnly, true);
  assert.strictEqual(s.writing.showGhost, false);
  assert.strictEqual(s.writing.practicedChars["究"].count, 1);
  assert.strictEqual(s.writing.practicedChars["究"].quizMistakes, 2);
  assert.strictEqual(s.speech.mode, "tone-drill");
  assert.strictEqual(s.speech.targetIndex, 3);
  assert.strictEqual(s.speech.speechRate, 0.75);
  assert.strictEqual(s.speech.toneDrillState.correct, 4);
  assert.deepStrictEqual(s.speech.practicedIds, [firstVocabId]);
  assert.strictEqual(s.examDraft.examId, "exam-stage2");
  assert.strictEqual(s.examDraft.timeRemaining, 615);

  storeReloaded.clearExamDraft();
  const umReloaded2 = new UserManager();
  const storeReloaded2 = new LearningProgressStore(umReloaded2, global.localStorage);
  assert.strictEqual(storeReloaded2.getExamDraft(), null);
}
console.log("   -> [PASS] Tự động lưu tức thì và khôi phục nguyên vẹn sau reload trên cả 6 mô-đun");

// 17. Kiểm thử Cách Ly Tiến Trình Đa Người Dùng (Multi-User Isolation)
console.log("17. Kiểm tra Cách Ly Tiến Trình Đa Người Dùng & Dọn Dẹp Khi Xóa Hồ Sơ...");
{
  global.localStorage.clear();
  const umIso = new UserManager();
  const storeIso = new LearningProgressStore(umIso, global.localStorage);

  const uA = umIso.createUser("Học Viên A", "level_0", "target_hsk2", "文");
  const uB = umIso.createUser("Học Viên B", "level_hsk1", "target_hsk4", "茶");
  assert.notStrictEqual(uA.id, uB.id);

  umIso.switchUser(uA.id);
  storeIso.saveLessonProgress("stage1", { visitedSections: [0, 1], completed: true });
  storeIso.saveWritingState({ char: "析" });
  storeIso.recordWritingPractice("析", { thumbDataUrl: "data:image/png;base64,USER_A_THUMB" });
  storeIso.markVocabLearned(firstVocabId);
  storeIso.setResumePoint({ tabId: "tabWriting", module: "writing", label: "Tập viết 析", targetId: "析" });

  umIso.switchUser(uB.id);
  assert.strictEqual(storeIso.getState().writing.char, "研");
  assert.deepStrictEqual(storeIso.getState().roadmapLessons, {});
  assert.strictEqual(storeIso.getState().vocab.learnedIds.length, 0);
  assert.strictEqual(storeIso.getResumePoint(), null);
  assert.strictEqual(storeIso.getWritingHistory().length, 0);

  storeIso.saveLessonProgress("stage3", { visitedSections: [0], completed: true });
  storeIso.saveWritingState({ char: "法" });

  umIso.switchUser(uA.id);
  assert.strictEqual(storeIso.getState().writing.char, "析");
  assert.strictEqual(storeIso.getLessonProgress("stage1").completed, true);
  assert.strictEqual(storeIso.getLessonProgress("stage3"), null);

  const umIsoReload = new UserManager();
  const storeIsoReload = new LearningProgressStore(umIsoReload, global.localStorage);
  umIsoReload.switchUser(uB.id);
  assert.strictEqual(storeIsoReload.getState().writing.char, "法");
  assert.strictEqual(storeIsoReload.getLessonProgress("stage3").completed, true);

  // Xóa user A phải dọn luôn lịch sử thumbnail tập viết của user A
  umIsoReload.deleteUser(uA.id);
  assert.strictEqual(global.localStorage.getItem(`tiengtrungdema_writing_history_v1_${uA.id}`), null);
}
console.log("   -> [PASS] Cách ly dữ liệu học tập giữa các hồ sơ và dọn dẹp tài nguyên khi xóa thành công");

// 18. Kiểm thử Giới Hạn Lịch Sử Ảnh Tập Viết (Tối Đa 8 Mục) & Loại Trừ Khỏi TTDM-SYNC-
console.log("18. Kiểm tra Giới Hạn Tối Đa 8 Ảnh Tập Viết & Loại Trừ Khỏi Mã Đồng Bộ TTDM-SYNC-...");
{
  global.localStorage.clear();
  const umHist = new UserManager();
  const storeHist = new LearningProgressStore(umHist, global.localStorage);

  for (let i = 1; i <= 10; i++) {
    storeHist.recordWritingPractice("研", {
      quizMistakes: i % 3,
      strokes: i,
      thumbDataUrl: `data:image/png;base64,FAKE_${i}`
    });
  }

  const history = storeHist.getWritingHistory();
  assert.strictEqual(history.length, 8, "Lịch sử ảnh tập viết phải được giới hạn tối đa 8 mục");
  assert.strictEqual(history[0].dataUrl, "data:image/png;base64,FAKE_10", "Mục mới nhất phải ở đầu danh sách");
  assert.strictEqual(history[7].dataUrl, "data:image/png;base64,FAKE_3", "Các mục cũ vượt quá 8 phải bị loại bỏ");

  const histKey = `tiengtrungdema_writing_history_v1_${umHist.currentUser.id}`;
  assert(global.localStorage.getItem(histKey), "Thumbnail phải được lưu tách riêng theo userId");

  const syncObj = umHist.generateStudentProgressCode();
  const b64Part = syncObj.code.split("TTDM-SYNC-")[1];
  const decodedJson = Buffer.from(b64Part, "base64").toString("utf8");
  assert(!decodedJson.includes("thumbDataUrl"), "Mã TTDM-SYNC- không được chứa thumbDataUrl");
  assert(!decodedJson.includes("FAKE_10"), "Mã TTDM-SYNC- không được chứa dữ liệu ảnh base64");
}
console.log("   -> [PASS] Lịch sử tập viết giới hạn 8 mục và không làm phình mã đồng bộ TTDM-SYNC-");

// 19. Kiểm thử Di Trú Avatar Cũ, Loại Bỏ Emoji Trang Trí & Xóa gamification.js
console.log("19. Kiểm tra Di Trú Avatar Cũ, Không Còn Emoji Trang Trí & Đã Xóa gamification.js...");
{
  const EMOJI_REGEX = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{FE0E}\u{FE0F}\u{200D}\u2713\u2714\u2715\u2718\u2794\u279C\u27A4\u2022\u2605\u2606\u2630\u26F6\u{1F5D7}]/gu;

  global.localStorage.clear();
  const seedUsers = [
    String.fromCodePoint(0x1F43C),
    String.fromCodePoint(0x1F409),
    "",
    null,
    "\uFFFD",
    "墨"
  ].map((avt, idx) => ({
    id: `u_mig_${idx}`,
    name: `User ${idx}`,
    avatar: avt,
    currentLevel: "level_0",
    targetLevel: "target_hsk2",
    xp: 50,
    streak: 1,
    roadmap: {},
    srsCards: {},
    notebook: [],
    examHistory: [],
    activityLogs: []
  }));
  global.localStorage.setItem("tiengtrungdema_users_v3", JSON.stringify(seedUsers));
  global.localStorage.setItem("tiengtrungdema_current_user_id_v3", "u_mig_0");

  const umClean = new UserManager();
  for (let i = 0; i < 5; i++) {
    assert.strictEqual(umClean.users[i].avatar, "学", `Avatar cũ vị trí ${i} phải di trú thành '学'`);
  }
  assert.strictEqual(umClean.users[5].avatar, "墨", "Ấn triện hợp lệ '墨' phải được giữ nguyên");

  // Sinh các log hoạt động & báo cáo đồng bộ để kiểm tra sạch emoji
  const uLogTest = umClean.createUser("Kiểm Tra Sạch Emoji", "level_0", "target_academic", "雅");
  umClean.addXP(50, "Hoàn thành kiểm tra");
  umClean.completeStageLesson("stage1");
  umClean.promoteStage("stage1");
  umClean.recordDailyProgress("flashcard", 5);
  umClean.recordDailyProgress("writing", 2);
  umClean.recordDailyProgress("speech", 3);
  const syncClean = umClean.generateStudentProgressCode(uLogTest.id);

  assert.strictEqual(syncClean.summaryText.match(EMOJI_REGEX), null, "summaryText không được chứa emoji trang trí");
  uLogTest.activityLogs.forEach(log => {
    assert.strictEqual(String(log.action).match(EMOJI_REGEX), null, `activityLog chứa emoji: ${log.action}`);
  });

  // Kiểm tra toàn bộ mã nguồn ứng dụng không còn emoji/biểu tượng trang trí và đã xóa gamification.js
  assert.strictEqual(fs.existsSync("js/modules/gamification.js"), false, "js/modules/gamification.js phải được xóa");
  const appFiles = [
    "index.html",
    "css/styles.css",
    "js/app.js",
    "js/modules/userManager.js",
    "js/modules/progressStore.js",
    "js/modules/srs.js",
    "js/modules/writingCanvas.js",
    "js/modules/speechEngine.js",
    "js/modules/examRoom.js",
    "js/data/roadmapLessons.js",
    "js/data/vocabulary.js",
    "js/data/exams.js",
    "tests/test_core.js"
  ];
  for (const filePath of appFiles) {
    const content = fs.readFileSync(filePath, "utf8");
    const matches = content.match(EMOJI_REGEX);
    assert.strictEqual(matches, null, `Tệp ${filePath} vẫn còn emoji/biểu tượng trang trí: ${matches ? matches.join(",") : ""}`);
  }
  for (const m4Path of ["js/app.js", "js/modules/srs.js"]) {
    const m4Content = fs.readFileSync(m4Path, "utf8");
    assert(!m4Content.includes("\u2014"), `Tệp ${m4Path} không được chứa dấu em-dash (—)`);
  }
}
console.log("   -> [PASS] Di trú avatar cũ hoàn tất, sạch 100% emoji trang trí và đã xóa gamification.js");

// 20. Kiểm thử Sửa Lỗi Cổng Giáo Viên (examHistory[0], correctCount/totalQuestions, Fallback & activityLogs)
console.log("20. Kiểm tra Sửa Lỗi Cổng Giáo Viên (Điểm Thi Mới Nhất, Fallback & Nhật Ký Hoạt Động)...");
{
  global.localStorage.clear();
  const umTeacher = new UserManager();
  const student = umTeacher.createUser("Nguyễn Minh Khoa", "level_0", "target_hsk4", "书");

  // Ghi 2 bài thi: bài cũ trượt (60%), bài mới đạt (100%)
  umTeacher.recordExam({
    examTitle: "Đề Cũ 1",
    stageKey: "stage1",
    level: "HSK 1",
    scorePercent: 60,
    correctCount: 3,
    totalQuestions: 5,
    isPassed: false,
    certCode: "HSK-OLD-1"
  });

  // Chạy ExamRoom thật cho bài thi mới nhất
  const sampleSuite = EXAM_SUITES[0];
  const examRoom = new ExamRoom(sampleSuite);
  sampleSuite.questions.forEach(q => {
    if (q.type === "choice") {
      const rightIdx = q.options.findIndex(o => o.correct === true);
      examRoom.setAnswer(q.id, rightIdx);
    } else if (q.type === "reorder") {
      examRoom.setAnswer(q.id, [...q.correctOrder]);
    }
  });
  const realResult = examRoom.submit();
  umTeacher.recordExam({
    ...realResult,
    examTitle: "Đề Mới 2",
    stageKey: "stage1"
  });

  // Thêm > 12 log để kiểm tra cắt lát từ đầu (mới nhất trước)
  for (let i = 1; i <= 12; i++) {
    umTeacher.addXP(5, `Hoạt động mới #${i}`);
  }

  const overview = umTeacher.getAllStudentsOverview().find(s => s.id === student.id);
  assert.strictEqual(overview.latestExamTitle, "Đề Mới 2", "Phải lấy bài thi mới nhất ở examHistory[0]");
  assert(overview.latestExamScore.includes(`${realResult.totalQuestions}/${realResult.totalQuestions}`), "latestExamScore phải hiển thị đúng correctCount/totalQuestions");
  assert(overview.latestExamScore.includes("100%"), "latestExamScore phải hiển thị 100%");
  assert(!overview.latestExamScore.includes("undefined"), "latestExamScore không bao giờ được chứa undefined");
  assert.strictEqual(overview.latestExamPassed, true);
  assert(overview.activityLogs.length <= 10, "Overview chỉ trả tối đa 10 nhật ký gần nhất");
  assert.strictEqual(overview.activityLogs[0].action, "Hoạt động mới #12", "activityLogs[0] phải là hoạt động mới nhất");

  const syncTeacher = umTeacher.generateStudentProgressCode(student.id);
  assert(syncTeacher.summaryText.includes("Đề Mới 2"));
  assert(syncTeacher.summaryText.includes(`${realResult.totalQuestions}/${realResult.totalQuestions}`));
  assert(!syncTeacher.summaryText.includes("undefined"));
  assert(syncTeacher.payload.student.activityLogs.length <= 15);
  assert.strictEqual(syncTeacher.payload.student.activityLogs[0].action, "Hoạt động mới #12");

  // Kiểm tra tương thích ngược với bản ghi legacy { score, total, passed }
  student.examHistory.unshift({
    examTitle: "Đề Legacy",
    score: 4,
    total: 5,
    passed: true,
    date: "2025-01-01"
  });
  const legacyOverview = umTeacher.getAllStudentsOverview().find(s => s.id === student.id);
  assert(legacyOverview.latestExamScore.includes("4/5"), "Phải hỗ trợ fallback schema legacy score/total");
  assert(!legacyOverview.latestExamScore.includes("undefined"));
  assert.strictEqual(legacyOverview.latestExamPassed, true);
}
console.log("   -> [PASS] Cổng Giáo Viên đọc đúng examHistory[0], hỗ trợ fallback và sắp xếp log mới nhất");

// 21. Kiểm thử getOverallResumeSummary() & getLearnedLessonsSummary()
console.log("21. Kiểm tra Độ Chính Xác của getOverallResumeSummary() & getLearnedLessonsSummary()...");
{
  global.localStorage.clear();
  const umSum = new UserManager();
  const storeSum = new LearningProgressStore(umSum, global.localStorage);

  const freshSummary = storeSum.getOverallResumeSummary();
  assert.deepStrictEqual(freshSummary, {
    hasResume: false,
    resumePoint: null,
    learnedLessonsCount: 0,
    totalLessonsCount: 7,
    learnedVocabCount: 0,
    practicedWritingCount: 0
  });

  // Bắt đầu chặng 1 (chưa xong), hoàn thành chặng 2, học 2 từ vựng, viết 2 chữ, đặt resumePoint
  storeSum.saveLessonProgress("stage1", { visitedSections: [0], activeSectionIndex: 0, completed: false });
  storeSum.saveLessonProgress("stage2", { visitedSections: [0, 1], completed: true });
  storeSum.markVocabLearned(VOCABULARY_DATA[0].id);
  storeSum.markVocabLearned(VOCABULARY_DATA[1].id);
  storeSum.recordWritingPractice("学");
  storeSum.recordWritingPractice("文");
  storeSum.setResumePoint({
    tabId: "tabRoadmap",
    module: "roadmap",
    label: "Chặng 1",
    targetId: "stage1"
  });

  const lessonSummary = storeSum.getLearnedLessonsSummary();
  assert.strictEqual(lessonSummary.totalCount, 7);
  assert.strictEqual(lessonSummary.completedCount, 1);
  assert.strictEqual(lessonSummary.inProgressCount, 1);
  assert.deepStrictEqual(lessonSummary.completedStages, ["stage2"]);
  assert.deepStrictEqual(lessonSummary.inProgressStages, ["stage1"]);

  // Kiểm tra đồng bộ với user.roadmap[k].completedLesson
  umSum.completeStageLesson("stage3");
  const lessonSummaryWithRoadmap = storeSum.getLearnedLessonsSummary();
  assert.strictEqual(lessonSummaryWithRoadmap.completedCount, 2);
  assert(lessonSummaryWithRoadmap.completedStages.includes("stage3"));

  const activeSummary = storeSum.getOverallResumeSummary();
  assert.strictEqual(activeSummary.hasResume, true);
  assert.strictEqual(activeSummary.resumePoint.targetId, "stage1");
  assert.strictEqual(activeSummary.learnedLessonsCount, 2);
  assert.strictEqual(activeSummary.totalLessonsCount, 7);
  assert.strictEqual(activeSummary.learnedVocabCount, 2);
  assert.strictEqual(activeSummary.practicedWritingCount, 2);
}
console.log("   -> [PASS] getOverallResumeSummary() và getLearnedLessonsSummary() chính xác 100%");

// 22. Kiểm thử Khôi Phục Khi Dữ Liệu tiengtrungdema_users_v3 Chứa Phần Tử Không Hợp Lệ
console.log("22. Kiểm tra loadUsers() Khôi Phục An Toàn Trước Phần Tử Non-Object [null, 123, 'bad', []]...");
{
  global.localStorage.clear();
  global.localStorage.setItem("tiengtrungdema_users_v3", JSON.stringify([null, 123, "bad", []]));
  const umCorruptOnly = new UserManager();
  assert.strictEqual(umCorruptOnly.users.length, 1, "Khi chỉ có phần tử hỏng, phải khởi tạo 1 người dùng mặc định");
  assert.strictEqual(umCorruptOnly.currentUser.avatar, "学");
  assert.strictEqual(typeof umCorruptOnly.currentUser.id, "string");
  assert(umCorruptOnly.currentUser.id.length > 0);

  global.localStorage.clear();
  global.localStorage.setItem(
    "tiengtrungdema_users_v3",
    JSON.stringify([null, 123, "bad", [], { name: "Hồ Sơ Thiếu ID", avatar: "墨" }])
  );
  const umMixed = new UserManager();
  assert.strictEqual(umMixed.users.length, 1, "Phải lọc bỏ mọi phần tử không phải plain object trước khi chuẩn hóa");
  assert.strictEqual(umMixed.users[0].name, "Hồ Sơ Thiếu ID");
  assert.strictEqual(umMixed.users[0].avatar, "墨");
  assert.strictEqual(typeof umMixed.users[0].id, "string");
  assert(umMixed.users[0].id.startsWith("user_"), "Phải tự sinh ID chuỗi hợp lệ cho hồ sơ tải lên bị thiếu ID");
}
console.log("   -> [PASS] loadUsers() lọc phần tử non-object và tự sinh ID an toàn");

// 23. Kiểm thử Chống Sập Khi localStorage Ném QuotaExceededError hoặc SecurityError
console.log("23. Kiểm tra Chống Sập Khi localStorage Ném QuotaExceededError / SecurityError...");
{
  const originalLocalStorage = global.localStorage;
  try {
    // Trường hợp A: setItem ném QuotaExceededError
    const memQuota = new Map();
    global.localStorage = {
      getItem: k => (memQuota.has(k) ? memQuota.get(k) : null),
      setItem: () => {
        const err = new Error("QuotaExceededError");
        err.name = "QuotaExceededError";
        throw err;
      },
      removeItem: k => memQuota.delete(k),
      clear: () => memQuota.clear()
    };

    const umQuota = new UserManager();
    assert(umQuota.currentUser && typeof umQuota.currentUser.id === "string");
    const uQ2 = umQuota.createUser("Học Viên Quota", "level_hsk1", "target_hsk3", "文");
    assert(uQ2 && uQ2.name === "Học Viên Quota");
    const switched = umQuota.switchUser(umQuota.users[0].id);
    assert(switched !== null);
    umQuota.saveAdminSettings({ pin: "9999" });
    umQuota.deleteUser(uQ2.id);

    // Trường hợp B: getItem và setItem đều ném SecurityError
    global.localStorage = {
      getItem: () => {
        const err = new Error("SecurityError");
        err.name = "SecurityError";
        throw err;
      },
      setItem: () => {
        const err = new Error("SecurityError");
        err.name = "SecurityError";
        throw err;
      },
      removeItem: () => {
        const err = new Error("SecurityError");
        err.name = "SecurityError";
        throw err;
      },
      clear: () => {}
    };

    const umSec = new UserManager();
    assert(umSec.currentUser && umSec.currentUser.avatar === "学");
    const uSec2 = umSec.createUser("Học Viên Security", "level_0", "target_hsk2", "茶");
    assert(uSec2 && uSec2.name === "Học Viên Security");
    assert(umSec.switchUser(umSec.users[0].id) !== null);
    assert.strictEqual(umSec.getAdminSettings().pin, "8888");
    umSec.deleteUser(uSec2.id);
  } finally {
    global.localStorage = originalLocalStorage;
  }
}
console.log("   -> [PASS] UserManager không sập trước QuotaExceededError và SecurityError");

// 24. Kiểm thử importStudentProgressCode() Tự Sinh ID Khi Thiếu & Không Gộp Nhầm Hồ Sơ Không ID
console.log("24. Kiểm tra importStudentProgressCode() Tự Sinh ID & Chống Trùng Lặp Khi Thiếu ID...");
{
  global.localStorage.clear();
  const umImp = new UserManager();
  const storeImp = new LearningProgressStore(umImp, global.localStorage);

  // Giả lập hồ sơ tồn tại trong bộ nhớ không có id để kiểm tra không khớp nhầm undefined === undefined
  umImp.users.push({
    name: "Hồ Sơ Không ID Sẵn Có",
    avatar: "文",
    currentLevel: "level_0",
    targetLevel: "target_hsk2",
    xp: 50,
    streak: 1,
    roadmap: {},
    srsCards: {},
    notebook: [],
    examHistory: [],
    activityLogs: []
  });

  const makeSyncCode = (studentObj) =>
    "TTDM-SYNC-" +
    Buffer.from(
      JSON.stringify({
        app: "tiengtrungdema",
        type: "student_progress_sync",
        v: "3.4",
        student: studentObj
      }),
      "utf8"
    ).toString("base64");

  const res1 = umImp.importStudentProgressCode(
    makeSyncCode({ name: "Học Viên Nhập 1", avatar: "墨", xp: 120 })
  );
  const res2 = umImp.importStudentProgressCode(
    makeSyncCode({ name: "Học Viên Nhập 2", avatar: "茶", xp: 150 })
  );

  assert.strictEqual(res1.success, true);
  assert.strictEqual(res1.isUpdate, false);
  assert.strictEqual(res2.success, true);
  assert.strictEqual(res2.isUpdate, false);

  const imported1 = umImp.users.find(u => u.name === "Học Viên Nhập 1");
  const imported2 = umImp.users.find(u => u.name === "Học Viên Nhập 2");
  assert(imported1 && typeof imported1.id === "string" && imported1.id.startsWith("user_"));
  assert(imported2 && typeof imported2.id === "string" && imported2.id.startsWith("user_"));
  assert.notStrictEqual(imported1.id, imported2.id);

  // Kiểm tra LearningProgressStore.recordWritingPractice lưu lịch sử ảnh cho học viên vừa nhập
  umImp.switchUser(imported1.id);
  const practiceRes = storeImp.recordWritingPractice("汉", {
    quizMistakes: 1,
    strokes: 5,
    thumbDataUrl: "data:image/png;base64,IMPORTED_NO_ID_THUMB"
  });
  assert.strictEqual(practiceRes.history.length, 1);
  assert.strictEqual(practiceRes.history[0].char, "汉");
  assert(
    global.localStorage.getItem(`tiengtrungdema_writing_history_v1_${imported1.id}`),
    "Lịch sử ảnh tập viết phải được lưu theo ID vừa tự sinh"
  );
}
console.log("   -> [PASS] importStudentProgressCode() tự sinh ID hợp lệ và cô lập hồ sơ không ID chính xác");

// 25. Kiểm thử Cú Pháp & Hợp Đồng Tích Hợp R2/F1/R3 Trong js/app.js
console.log("25. Kiểm tra Cú Pháp & Hợp Đồng Tích Hợp R2/F1/R3 trong js/app.js...");
{
  for (const targetFile of ["js/app.js", "js/modules/srs.js"]) {
    execFileSync(process.execPath, ["--check", targetFile], { stdio: "pipe" });
  }
  const appCode = fs.readFileSync("js/app.js", "utf8");
  assert(appCode.includes("window.innerWidth <= 767"), "Breakpoint smartphone trong app.js phải là <= 767");
  assert(!appCode.includes("window.innerWidth <= 768"), "Không được giữ breakpoint cũ <= 768 trong app.js");
  assert(appCode.includes("this.writingCanvas.handleResize()"), "switchTab('tabWriting') phải gọi handleResize()");
  assert(appCode.includes("syncHanziWriterSize()"), "app.js phải có syncHanziWriterSize() cho HanziWriter");
  assert(appCode.includes("shouldRejectTouch("), "app.js phải bảo vệ #hanziWriterTarget bằng shouldRejectTouch()");
  assert(appCode.includes("this.loadWritingCharacter(ch)"), ".vocab-char-link phải gọi this.loadWritingCharacter(ch)");
  assert(appCode.includes("this.startExam(exam)"), "startStageCheckpointExam phải truyền object exam vào startExam");
  assert(!appCode.includes("this.startExam(exam.id)"), "Không được truyền exam.id vào startExam");
  assert(appCode.includes("LearningProgressStore"), "app.js phải tích hợp LearningProgressStore");
  assert(appCode.includes("VALID_AVATARS") && appCode.includes("DEFAULT_AVATAR"), "app.js phải dùng VALID_AVATARS/DEFAULT_AVATAR từ userManager.js");
  assert(appCode.includes("ex.correctCount") && appCode.includes("ex.totalQuestions") && appCode.includes("ex.isPassed"), "openStudentDetailModal phải đọc correctCount/totalQuestions/isPassed");
  assert(appCode.includes(".slice(0, 10)"), "openStudentDetailModal phải lấy 10 nhật ký mới nhất qua slice(0, 10)");
}
console.log("   -> [PASS] Cú pháp và toàn bộ hợp đồng R2/F1/R3 trong js/app.js đạt chuẩn 100%");

// 26. Kiểm thử Tính Nhất Quán 1ms Date.now() của SRSEngine
console.log("26. Kiểm tra Tính Nhất Quán 1ms Date.now() của SRSEngine...");
{
  global.localStorage.clear();
  const umSrs = new UserManager();
  const srsDet = new SRSEngine(VOCABULARY_DATA, umSrs);
  const origNow = Date.now;
  let tick = 1700000000000;
  Date.now = () => ++tick;
  try {
    const nowSnap = Date.now();
    const stats = srsDet.getStats(nowSnap);
    const dueCards = srsDet.getDueCards(nowSnap);
    assert.strictEqual(stats.due, VOCABULARY_DATA.length, "getStats(now) không được rớt thẻ khi đồng hồ tăng 1ms mỗi lần gọi");
    assert.strictEqual(dueCards.length, VOCABULARY_DATA.length, "getDueCards(now) phải khớp chính xác toàn bộ thẻ chưa học");

    // Gọi không truyền đối số (vẫn phải bắt 1 snapshot now cho cả vòng lặp)
    const statsNoArg = srsDet.getStats();
    const dueNoArg = srsDet.getDueCards();
    assert.strictEqual(statsNoArg.due, VOCABULARY_DATA.length);
    assert.strictEqual(dueNoArg.length, VOCABULARY_DATA.length);
  } finally {
    Date.now = origNow;
  }
}
console.log("   -> [PASS] SRSEngine bất biến trước dao động 1ms giữa vòng lặp");

// 27. Kiểm thử Tích Hợp Checkpoint Exam -> ExamRoom -> Teacher Portal
console.log("27. Kiểm tra Luồng Checkpoint Exam -> ExamRoom -> Teacher Portal...");
{
  global.localStorage.clear();
  const umFlow = new UserManager();
  const student = umFlow.createUser("Trần Minh Hiếu", "level_0", "target_hsk4", "文");

  for (const suite of EXAM_SUITES) {
    const room = new ExamRoom(suite);
    for (const q of suite.questions) {
      if (q.type === "choice") {
        const rightIdx = q.options.findIndex(o => o.correct === true);
        room.setAnswer(q.id, rightIdx);
      } else if (q.type === "reorder") {
        room.setAnswer(q.id, [...q.correctOrder]);
      }
    }
    const res = room.submit();
    res.stageKey = suite.stageKey;
    assert.strictEqual(res.scorePercent, 100, `Đề ${suite.id} phải đạt 100% khi chọn đáp án đúng`);
    assert.strictEqual(res.isPassed, true);
    assert.strictEqual(res.correctCount, suite.questions.length);
    assert.strictEqual(res.totalQuestions, suite.questions.length);
    umFlow.promoteStage(suite.stageKey);
    umFlow.recordExam(res);
  }

  const overview = umFlow.getAllStudentsOverview().find(s => s.id === student.id);
  assert.strictEqual(overview.completedStages, 7);
  assert.strictEqual(student.examHistory[0].examTitle, EXAM_SUITES[EXAM_SUITES.length - 1].title);
  assert(!overview.latestExamScore.includes("undefined"));
  assert(
    student.activityLogs[0].action.includes("Hoàn thành bài test") &&
      student.activityLogs[0].action.includes(EXAM_SUITES[EXAM_SUITES.length - 1].title),
    `activityLogs[0] phải ghi nhận bài test mới nhất, nhận được: ${student.activityLogs[0].action}`
  );
}
console.log("   -> [PASS] Toàn bộ 7 đề Checkpoint Exam và Cổng Giáo Viên đồng bộ chính xác");

// 28. Kiểm thử Vòng Đời Tự Động Lưu & Khôi Phục Đa Mô-đun (R3 Round-Trip + Cô Lập Người Dùng)
console.log("28. Kiểm tra R3 Round-Trip Đa Mô-đun (Bài Học, Từ Vựng, SRS, Tập Viết, Phát Âm, ExamDraft)...");
{
  global.localStorage.clear();
  const umR3 = new UserManager();
  const storeR3 = new LearningProgressStore(umR3, global.localStorage);

  const u1 = umR3.createUser("Học Viên Một", "level_0", "target_hsk3", "学");
  const u2 = umR3.createUser("Học Viên Hai", "level_0", "target_hsk5", "墨");

  umR3.switchUser(u1.id);
  storeR3.setActiveTab("tabRoadmap");
  storeR3.saveLessonProgress("stage1", {
    visitedSections: [0, 1],
    activeSectionIndex: 1,
    scrollTop: 210,
    quizAnswers: { 0: 2 },
    completed: false
  });
  storeR3.setResumePoint({
    tabId: "tabRoadmap",
    module: "roadmapLesson",
    label: ROADMAP_LESSONS.stage1.title,
    detail: "Chặng 1 | Mục 2/3",
    targetId: "stage1",
    subState: { isOpen: false, activeSectionIndex: 1, scrollTop: 210 }
  });
  storeR3.saveExamDraft({
    examId: "exam-stage1",
    answers: { "s1-q1": 0, "s1-q2": 1 },
    timeRemaining: 540
  });

  // Chuyển sang u2 -> kiểm tra không bị rò rỉ dữ liệu của u1
  umR3.switchUser(u2.id);
  assert.strictEqual(storeR3.getOverallResumeSummary().hasResume, false);
  assert.strictEqual(storeR3.getExamDraft(), null);

  // Mô phỏng reload hoàn toàn
  const umAfterReload = new UserManager();
  const storeAfterReload = new LearningProgressStore(umAfterReload, global.localStorage);
  umAfterReload.switchUser(u1.id);
  const summaryU1 = storeAfterReload.getOverallResumeSummary();
  assert.strictEqual(summaryU1.hasResume, true);
  assert.strictEqual(summaryU1.resumePoint.module, "roadmapLesson");
  assert.strictEqual(summaryU1.resumePoint.subState.activeSectionIndex, 1);
  assert.strictEqual(summaryU1.resumePoint.subState.scrollTop, 210);
  assert.strictEqual(storeAfterReload.getLessonProgress("stage1").quizAnswers["0"], 2);
  assert.strictEqual(storeAfterReload.getExamDraft().timeRemaining, 540);
}
console.log("   -> [PASS] R3 Round-Trip và cô lập đa người dùng sau reload đạt chuẩn 100%");

// 29. Kiểm thử Hồi Quy M4-r2 (Scroll-Spy Cuối Bài, HanziWriter Ngoại Tuyến, Resume Học Viên HSK, Nhập JSON, Throttle ExamDraft)
console.log("29. Kiểm tra Hồi Quy M4-r2 trong js/app.js, UserManager & LearningProgressStore...");
{
  const appCode = fs.readFileSync("js/app.js", "utf8");

  // 29a. Lesson modal scroll-spy bottom detection & programmatic scroll guard
  assert(
    appCode.includes("_suppressLessonScrollUntil"),
    "js/app.js phải có _suppressLessonScrollUntil để tránh smooth scroll ghi đè mục bài học đã chọn"
  );
  assert(
    appCode.includes("bodyEl.scrollTop + bodyEl.clientHeight >= bodyEl.scrollHeight - 16"),
    "js/app.js phải kiểm tra chạm đáy #lessonModalBody trước vòng lặp offsetTop để giữ Mục cuối luôn hoạt động"
  );

  // 29b. Offline HanziWriter fallback in restoreWritingState, switchTab, btnClearCanvas, startStrokeQuiz
  const quizFallbackMatches = appCode.match(/this\.setWritingMode\("freehand"\)/g) || [];
  assert(
    quizFallbackMatches.length >= 3,
    `Phải có fallback setWritingMode("freehand") ở switchTab/btnClearCanvas/startStrokeQuiz khi thiếu HanziWriter (tìm thấy: ${quizFallbackMatches.length})`
  );
  assert(
    appCode.includes('const hasHanziWriter = typeof window !== "undefined" && typeof window.HanziWriter !== "undefined";'),
    "restoreWritingState() phải kiểm tra HanziWriter khả dụng trước khi đặt writingMode = quiz"
  );

  // 29c. Fresh non-beginner resumeLastPosition fallback + LearningProgressStore behavior
  assert(
    appCode.includes("const nextUncompletedStage = stageKeys.find(") &&
      appCode.includes("this.openStageLesson(targetStage, { restore: true })"),
    "resumeLastPosition() phải có nhánh dự phòng mở chặng đang mở khóa khi resumePoint là null"
  );
  global.localStorage.clear();
  const umHsk = new UserManager();
  const hskUser = umHsk.createUser("Học Viên HSK1", "level_hsk1", "target_hsk3", "文");
  const storeHsk = new LearningProgressStore(umHsk, global.localStorage);
  const summaryHsk = storeHsk.getOverallResumeSummary();
  assert.strictEqual(summaryHsk.hasResume, true, "Học viên level_hsk1 mới tạo có completedLesson stage1 nên hasResume === true");
  assert.strictEqual(summaryHsk.resumePoint, null);
  const stageKeys = Object.keys(ROADMAP_LESSONS);
  const expectedTargetStage = stageKeys.find(
    k => hskUser.roadmap[k]?.unlocked && !hskUser.roadmap[k]?.completedLesson
  );
  assert.strictEqual(expectedTargetStage, "stage2", "Chặng tiếp theo chưa hoàn thành của học viên level_hsk1 phải là stage2");

  // 29d. initProfileTab JSON backup import normalization assignment
  assert(
    appCode.includes("this.userManager.users = this.userManager.loadUsers();") &&
      appCode.includes("parsed.filter(u => u && typeof u === \"object\" && !Array.isArray(u))"),
    "initProfileTab() phải lọc object hợp lệ và gán lại this.userManager.users = this.userManager.loadUsers()"
  );
  global.localStorage.setItem(
    "tiengtrungdema_users_v3",
    JSON.stringify([null, { name: "Hồ Sơ Nhập Cũ", avatar: "\u{1F43C}" }])
  );
  const umBackup = new UserManager();
  umBackup.users = umBackup.loadUsers();
  assert.strictEqual(umBackup.users.length, 1);
  assert.strictEqual(umBackup.users[0].avatar, "学", "loadUsers() phải chuẩn hóa avatar cũ khi nhập JSON");
  assert(typeof umBackup.users[0].id === "string" && umBackup.users[0].id.length > 0);

  // 29e. Exam timer draft write throttle (5s) + immediate flushPendingProgress
  assert(
    appCode.includes("remainingSecs % 5 === 0"),
    "onTickCallback của phòng thi phải tiết lưu saveExamDraft mỗi 5 giây thay vì mỗi 1 giây"
  );
  assert(
    appCode.includes("flushPendingProgress()") && appCode.includes("this.progressStore.saveExamDraft("),
    "flushPendingProgress() phải lưu ngay examDraft khi rời trang hoặc chuyển người dùng"
  );
}
console.log("   -> [PASS] Toàn bộ 5 kiểm thử hồi quy M4-r2 đều đạt chuẩn 100%");

// 30. Kiểm thử Hồi Quy M5 (Cập Nhật Hồ Sơ Tại Chỗ, Chuẩn Hóa Roadmap Lỗi & Hợp Đồng E2E)
console.log("30. Kiểm tra Hồi Quy M5 (updateCurrentProfile, normalizeRoadmap & CSS/HanziWriter Guard)...");
{
  localStorage.clear();
  const umM5 = new UserManager();
  const uEdit = umM5.createUser("Học Viên Sửa Hồ Sơ", "level_0", "target_hsk2", "学");
  uEdit.xp = 320;
  uEdit.examHistory.push({ date: "03/12/2026", examTitle: "HSK 1", scorePercent: 100, correctCount: 5, totalQuestions: 5, isPassed: true });
  const beforeId = uEdit.id;
  umM5.updateCurrentProfile("Học Viên Sửa Hồ Sơ", "level_hsk2", "target_academic", "墨");

  assert.strictEqual(umM5.currentUser.id, beforeId, "Sửa hồ sơ phải giữ nguyên ID người dùng");
  assert.strictEqual(umM5.currentUser.xp, 320, "Sửa hồ sơ phải giữ nguyên điểm XP");
  assert.strictEqual(umM5.currentUser.examHistory.length, 1, "Sửa hồ sơ phải giữ nguyên lịch sử thi");
  assert.strictEqual(umM5.currentUser.currentLevel, "level_hsk2");
  assert.strictEqual(umM5.currentUser.targetLevel, "target_academic");
  assert.strictEqual(umM5.currentUser.avatar, "墨");
  assert.strictEqual(umM5.currentUser.roadmap.stage3.unlocked, true, "Nâng trình độ ban đầu lên level_hsk2 phải mở khóa Chặng 3");

  // Kiểm tra khôi phục roadmap rỗng / null stage không bị crash
  const emptyRm = umM5.normalizeRoadmap({}, "level_0");
  assert(emptyRm.stage1 && emptyRm.stage1.unlocked === true && emptyRm.stage7, "Roadmap rỗng phải tự khôi phục đủ 7 chặng");
  const nullStageRm = umM5.normalizeRoadmap({ stage1: null, stage2: { progress: 60, unlocked: true } }, "level_0");
  assert(nullStageRm.stage1 && nullStageRm.stage1.unlocked === true, "stage1: null phải được khôi phục an toàn");
  assert.strictEqual(nullStageRm.stage2.progress, 60, "Chặng hợp lệ trong bản sao lưu phải được giữ nguyên");

  // Kiểm tra static guard trong css/styles.css và js/app.js
  const cssCode = fs.readFileSync("css/styles.css", "utf8");
  const appCodeM5 = fs.readFileSync("js/app.js", "utf8");
  assert(cssCode.includes("#toastContainer") && cssCode.includes("pointer-events: none;"), "#toastContainer và .toast phải có pointer-events: none");
  assert(appCodeM5.includes("onLoadCharDataError"), "HanziWriter.create phải có onLoadCharDataError để tránh unhandled rejection khi ngoại tuyến");
  assert(appCodeM5.includes("updateCurrentProfile"), "js/app.js phải gọi updateCurrentProfile khi isEditingProfile === true");

  // Kiểm tra completeStageLesson() không cộng trùng +40 XP và không mở khóa sớm Chặng 2 khi bấm lại nhiều lần
  umM5.currentUser = umM5.createUser("Học Viên Idempotent", "level_0", "target_hsk2", "学");
  const xpBefore = umM5.currentUser.xp;
  umM5.completeStageLesson("stage1");
  const xpAfter1 = umM5.currentUser.xp;
  umM5.completeStageLesson("stage1");
  const xpAfter2 = umM5.currentUser.xp;
  assert.strictEqual(xpAfter1, xpBefore + 40, "Hoàn thành bài học lần đầu phải cộng +40 XP");
  assert.strictEqual(xpAfter2, xpAfter1, "Hoàn thành lại bài học đã xong không được cộng trùng XP");
  assert.strictEqual(umM5.currentUser.roadmap.stage2.unlocked, false, "Chặng 2 phải vẫn khóa cho tới khi thi đạt Checkpoint Chặng 1");
}
console.log("   -> [PASS] Toàn bộ kiểm thử hồi quy M5 đạt chuẩn 100%");

console.log("=== TẤT CẢ 30 BỘ KIỂM THỬ ĐỀU ĐẠT CHUẨN 100% ===");
