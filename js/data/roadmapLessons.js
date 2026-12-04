/**
 * tiengtrungdema - Data Nội Dung Bài Học Tương Tác Theo Chặng & Hướng Dẫn Sử Dụng
 */

export const ROADMAP_LESSONS = {
  stage1: {
    badge: "Chặng 1: Nhập Môn",
    title: "Ngữ Âm Bính Âm (Pinyin), 4 Thanh Điệu & 214 Bộ Thủ",
    xpReward: 40,
    sections: [
      {
        title: "1. Hệ thống 4 Thanh Điệu (四声) & Quy Tắc Biến Điệu",
        content: `
          <p>Tiếng Trung chuẩn gồm 4 thanh điệu chính và 1 thanh nhẹ. Bấm vào từng thẻ bên dưới để nghe giọng đọc chuẩn:</p>
          <div class="pinyin-audio-grid">
            <button type="button" class="pinyin-audio-chip" data-speak="妈"><span class="py-syl">mā (Thanh 1)</span><span class="py-hz hanzi-font">妈 - Mẹ</span><span class="py-note">Cao, đều (55)</span></button>
            <button type="button" class="pinyin-audio-chip" data-speak="麻"><span class="py-syl">má (Thanh 2)</span><span class="py-hz hanzi-font">麻 - Gai</span><span class="py-note">Đi lên (35)</span></button>
            <button type="button" class="pinyin-audio-chip" data-speak="马"><span class="py-syl">mǎ (Thanh 3)</span><span class="py-hz hanzi-font">马 - Ngựa</span><span class="py-note">Xuống rồi lên (214)</span></button>
            <button type="button" class="pinyin-audio-chip" data-speak="骂"><span class="py-syl">mà (Thanh 4)</span><span class="py-hz hanzi-font">骂 - Mắng</span><span class="py-note">Rơi mạnh (51)</span></button>
            <button type="button" class="pinyin-audio-chip" data-speak="你好"><span class="py-syl">ní hǎo</span><span class="py-hz hanzi-font">你好 - Xin chào</span><span class="py-note">Biến điệu 3+3</span></button>
            <button type="button" class="pinyin-audio-chip" data-speak="谢谢"><span class="py-syl">xièxie</span><span class="py-hz hanzi-font">谢谢 - Cảm ơn</span><span class="py-note">Thanh nhẹ cuối</span></button>
          </div>
          <p style="margin-top: 8px;"><strong>Quy tắc biến điệu quan trọng:</strong> Khi hai thanh 3 đi liền nhau, chữ đầu bắt buộc biến thành thanh 2 (Ví dụ: <em>nǐ + hǎo = ní hǎo</em>; <em>kě + yǐ = ké yǐ</em>).</p>
          <p style="margin-top: 6px;"><strong>7 Quy tắc viết chữ cơ bản cho người mới:</strong> Ngang trước sổ sau (十), Phẩy trước mác sau (人), Trên trước dưới sau (三), Trái trước phải sau (好), Ngoài trước trong sau (同), Vào trước đóng sau (国), Giữa trước hai bên sau (小).</p>
        `
      },
      {
        title: "2. Bộ Thủ Hán Tự Nền Tảng Có Phát Âm Bản Ngữ",
        vocabList: [
          { hanzi: "氵", pinyin: "shuǐ", mean: "Bộ Thủy (Nước, sông suối) - Ví dụ: 汉 (Hán), 洗 (Tẩy), 没 (Một)" },
          { hanzi: "亻", pinyin: "rén", mean: "Bộ Nhân đứng (Con người) - Ví dụ: 你 (Bạn), 他 (Anh ấy), 们 (Chúng tôi)" },
          { hanzi: "口", pinyin: "kǒu", mean: "Bộ Khẩu (Miệng, lời nói) - Ví dụ: 叫 (Gọi), 吃 (Ăn), 喝 (Uống)" },
          { hanzi: "木", pinyin: "mù", mean: "Bộ Mộc (Cây cối, gỗ) - Ví dụ: 机 (Cơ), 析 (Tích), 本 (Bản)" },
          { hanzi: "讠", pinyin: "yán", mean: "Bộ Ngôn (Lời nói, ngôn ngữ) - Ví dụ: 论 (Luận), 设 (Thiết), 词 (Từ)" }
        ]
      },
      {
        title: "3. Bài Tập Tương Tác Củng Cố Kiến Thức",
        quiz: {
          question: "Khi hai chữ cùng mang thanh 3 đi liền nhau (ví dụ: 你 nǐ và 好 hǎo), chữ đầu tiên sẽ phát âm biến điệu thành thanh mấy?",
          options: [
            { text: "A. Giữ nguyên thanh 3 ban đầu", correct: false },
            { text: "B. Biến thành thanh 2 (đọc là: ní hǎo)", correct: true },
            { text: "C. Biến thành thanh 4 dứt khoát (nì hǎo)", correct: false },
            { text: "D. Biến thành thanh 1 ngang bằng (nī hǎo)", correct: false }
          ],
          explanation: "Quy tắc ngữ âm chuẩn: Khi hai âm tiết mang thanh 3 đi liền nhau, âm tiết thứ nhất bắt buộc phải đọc biến điệu thành thanh 2."
        }
      }
    ]
  },

  stage2: {
    badge: "Chặng 2: Nền Tảng",
    title: "Cấu Trúc Câu Cơ Bản HSK 1 - 2 & Giao Tiếp Đời Sống",
    xpReward: 50,
    sections: [
      {
        title: "1. Ngữ Pháp Trọng Điểm: Câu Chữ 是 (shì) & Có/Không 有 (yǒu)",
        content: `
          <ul style="padding-left: 20px; margin: 8px 0; line-height: 1.6;">
            <li><strong>Câu khẳng định với 是:</strong> Chủ ngữ + 是 + Tân ngữ.<br>Ví dụ: <em>我是大学生 (Wǒ shì dàxuéshēng - Tôi là sinh viên đại học).</em></li>
            <li><strong>Câu phủ định:</strong> Chủ ngữ + 不是 + Tân ngữ.<br>Ví dụ: <em>他不是老师 (Tā bù shì lǎoshī - Anh ấy không phải là giáo viên).</em></li>
            <li><strong>Câu hỏi nghi vấn với 吗:</strong> Mệnh đề + 吗?<br>Ví dụ: <em>你懂了吗? (Nǐ dǒng le ma? - Bạn đã hiểu chưa?)</em></li>
            <li><strong>Sở hữu / Tồn tại với 有:</strong> Chủ ngữ + 有 + Tân ngữ. Lưu ý: Phủ định của 有 bắt buộc phải dùng <strong>没有 (méiyǒu)</strong>, tuyệt đối không nói 不有!</li>
          </ul>
        `
      },
      {
        title: "2. Mẫu Câu Thực Hành Giao Tiếp",
        vocabList: [
          { hanzi: "学习", pinyin: "xuéxí", mean: "Học tập - 我们每天都在认真学习汉语。" },
          { hanzi: "准备", pinyin: "zhǔnbèi", mean: "Chuẩn bị - 我们已经为考试做好了准备。" },
          { hanzi: "帮助", pinyin: "bāngzhù", mean: "Giúp đỡ - 谢谢你的热情帮助！" }
        ]
      },
      {
        title: "3. Bài Tập Tương Tác Nhanh",
        quiz: {
          question: "Để phủ định động từ '有' (có), trong tiếng Trung ta dùng phó từ phủ định nào?",
          options: [
            { text: "A. 不 (bù)", correct: false },
            { text: "B. 没 (méi) thành 没有 (méiyǒu)", correct: true },
            { text: "C. 别 (bié)", correct: false },
            { text: "D. 莫 (mò)", correct: false }
          ],
          explanation: "Riêng động từ '有' chỉ được phủ định bằng '没' thành '没有', tuyệt đối không được nói '不有'."
        }
      }
    ]
  },

  stage3: {
    badge: "Chặng 3: HSK 3",
    title: "Trung Cấp HSK 3: Cấu Trúc So Sánh, Liên Từ Ghép & Bổ Ngữ Kết Quả",
    xpReward: 55,
    sections: [
      {
        title: "1. Ngữ Pháp Trọng Tâm: Câu So Sánh 比 & Bổ Ngữ Kết Quả",
        content: `
          <ul style="padding-left: 20px; margin: 8px 0; line-height: 1.6;">
            <li><strong>Câu so sánh chữ 比 (bǐ):</strong> A + 比 + B + Tính từ.<br>Ví dụ: <em>今天比昨天冷 (Jīntiān bǐ zuótiān lěng - Hôm nay lạnh hơn hôm qua). Không dùng '很' trước tính từ.</em></li>
            <li><strong>Bổ ngữ kết quả:</strong> Động từ + (完, 懂, 见, 到, 清楚).<br>Ví dụ: <em>这个问题我终于弄清楚了 (Vấn đề này tôi cuối cùng đã làm sáng tỏ).</em></li>
            <li><strong>Cặp liên từ diễn đạt:</strong> 虽然...但是... (Tuy... nhưng...); 因为...所以... (Bởi vì... cho nên...).</li>
          </ul>
        `
      },
      {
        title: "2. Từ Vựng Trọng Tâm HSK 3",
        vocabList: [
          { hanzi: "提高", pinyin: "tígāo", mean: "Nâng cao - 显著提高学术汉语水平。" },
          { hanzi: "解决", pinyin: "jiějué", mean: "Giải quyết - 成功解决了学习中的难题。" },
          { hanzi: "清楚", pinyin: "qīngchu", mean: "Rõ ràng, sáng tỏ - 请把问题解释清楚。" }
        ]
      },
      {
        title: "3. Bài Tập Tương Tác Củng Cố",
        quiz: {
          question: "Trong câu: '这个问题我终于弄____了', từ nào sau đây điền vào làm bổ ngữ kết quả chuẩn ngữ pháp nhất?",
          options: [
            { text: "A. 清楚 (rõ ràng, làm sáng tỏ)", correct: true },
            { text: "B. 问 (hỏi)", correct: false },
            { text: "C. 正在 (đang)", correct: false },
            { text: "D. 很多 (rất nhiều)", correct: false }
          ],
          explanation: "'弄清楚' (nòng qīngchu): Động từ '弄' kết hợp với tính từ '清楚' làm bổ ngữ kết quả, biểu thị kết quả làm sáng tỏ vấn đề."
        }
      }
    ]
  },

  stage4: {
    badge: "Chặng 4: HSK 4",
    title: "Trung Cấp Cao HSK 4: Câu Chữ 把, Câu Bị Động 被 & Bổ Ngữ Khả Năng",
    xpReward: 65,
    sections: [
      {
        title: "1. Ngữ Pháp Trọng Tâm: Câu Chữ 把 & Câu Chữ 被",
        content: `
          <ul style="padding-left: 20px; margin: 8px 0; line-height: 1.6;">
            <li><strong>Câu chữ 把:</strong> Chủ ngữ + 把 + Tân ngữ + Động từ + Thành phần khác.<br>Dùng khi muốn nhấn mạnh sự xử lý, làm biến đổi trạng thái của tân ngữ.<br>Ví dụ: <em>请把作业交给我 (Xin hãy nộp bài tập cho tôi).</em></li>
            <li><strong>Câu bị động chữ 被:</strong> Đối tượng chịu tác động + 被 + Chủ thể gây ra + Động từ + Thành phần khác.<br>Ví dụ: <em>钱包被小偷偷走了 (Ví tiền bị tên trộm lấy mất rồi).</em></li>
            <li><strong>Bổ ngữ khả năng:</strong> Động từ + 得 / 不 + Bổ ngữ kết quả (Ví dụ: 看得懂 - đọc hiểu được; 做不完 - làm không hết).</li>
          </ul>
        `
      },
      {
        title: "2. Từ Vựng Trọng Tâm HSK 4",
        vocabList: [
          { hanzi: "关键", pinyin: "guānjiàn", mean: "Mấu chốt - 抓住了解决问题的关键环节。" },
          { hanzi: "考虑", pinyin: "kǎolǜ", mean: "Cân nhắc, suy xét - 需要全面考虑各种实际情况。" },
          { hanzi: "顺利", pinyin: "shùnlì", mean: "Thuận lợi - 祝你面试工作一切顺利。" }
        ]
      },
      {
        title: "3. Bài Tập Tương Tác",
        quiz: {
          question: "Trong câu chữ 把: '他把电脑____了', cụm từ nào điền vào vị trí vị ngữ là chuẩn xác?",
          options: [
            { text: "A. 修好 (Động từ + Bổ ngữ kết quả hoàn tất)", correct: true },
            { text: "B. 买 (động từ đơn lẻ chưa có thành phần khác)", correct: false },
            { text: "C. 正在 (phó từ chỉ thì tiếp diễn)", correct: false },
            { text: "D. 电脑 (lặp lại tân ngữ)", correct: false }
          ],
          explanation: "Trong câu chữ 把, vị ngữ không thể là một động từ đơn độc mà phía sau bắt buộc phải có thành phần khác như Bổ ngữ kết quả (修好 - sửa xong xuôi)."
        }
      }
    ]
  },

  stage5: {
    badge: "Chặng 5: HSK 5",
    title: "Cao Cấp HSK 5: Kỹ Năng Đọc Hiểu Báo Chí & Phân Tích Câu Phức Đa Tầng",
    xpReward: 75,
    sections: [
      {
        title: "1. Kỹ Năng Phân Tích Câu Dài Nhiều Tầng Định Ngữ",
        content: `
          <p>Văn bản báo chí và nghị luận HSK 5 thường có định ngữ rất dài trước trợ từ <strong>的 (de)</strong>. 3 bước đọc hiểu nhanh:</p>
          <ol style="padding-left: 20px; margin: 8px 0; line-height: 1.6;">
            <li>Tìm nòng cốt câu: Chủ ngữ chính + Động từ vị ngữ + Danh từ trung tâm ngữ.</li>
            <li>Tách bỏ các mệnh đề dài trước trợ từ '的' để nắm ý chính tức thì.</li>
            <li>Dịch ngược từ danh từ trung tâm ngữ trở về trước để hiểu trọn vẹn ngữ nghĩa.</li>
          </ol>
        `
      },
      {
        title: "2. Thuật Ngữ & Từ Vựng Báo Chí HSK 5",
        vocabList: [
          { hanzi: "趋势", pinyin: "qūshì", mean: "Xu thế - 清晰展现了全球变暖的演进趋势。" },
          { hanzi: "核心", pinyin: "héxīn", mean: "Cốt lõi - 科技创新是现代产业升级的核心驱动力。" },
          { hanzi: "价值", pinyin: "jiàzhí", mean: "Giá trị - 蕴含着深刻的当代伦理与社会价值。" }
        ]
      },
      {
        title: "3. Bài Tập Tương Tác",
        quiz: {
          question: "Trong cụm danh từ tiếng Trung có trợ từ '的', thành phần đứng trước '的' có chức năng ngữ pháp gì?",
          options: [
            { text: "A. Định ngữ (thành phần bổ nghĩa làm rõ tính chất, phạm vi)", correct: true },
            { text: "B. Trung tâm ngữ (danh từ được nói tới)", correct: false },
            { text: "C. Trạng ngữ thời gian", correct: false },
            { text: "D. Bổ ngữ khả năng", correct: false }
          ],
          explanation: "Cấu trúc định - trung: [Định ngữ] + 的 + [Trung tâm ngữ]. Định ngữ đứng trước để giới hạn, bổ nghĩa làm rõ cho danh từ trung tâm."
        }
      }
    ]
  },

  stage6: {
    badge: "Chặng 6: HSK 6",
    title: "Cao Cấp HSK 6: Thành Ngữ 4 Chữ Kinh Điển & Ngữ Pháp Chuyên Sâu",
    xpReward: 85,
    sections: [
      {
        title: "1. Tinh Hoa Thành Ngữ 4 Chữ (成语) & Văn Phong Trang Trọng",
        content: `
          <p>Thành ngữ 4 chữ là đỉnh cao biểu đạt trong văn bản cao cấp HSK 6:</p>
          <ul style="padding-left: 20px; margin: 8px 0; line-height: 1.6;">
            <li><strong>循序渐进 (xún xù jiàn jìn - Tuần tự tiệm tiến):</strong> Học tập và nghiên cứu từng bước có hệ thống, không nóng vội đốt cháy giai đoạn.</li>
            <li><strong>持之以恒 (chí zhī yǐ héng - Trì chi dĩ hằng):</strong> Giữ vững sự kiên định bền bỉ suốt thời gian dài.</li>
            <li><strong>锲而不舍 (qiè ér bù shě - Khiết nhi bất xả):</strong> Chạm khắc không ngừng, kiên trì theo đuổi tới cùng.</li>
          </ul>
        `
      },
      {
        title: "2. Từ Vựng & Cấu Trúc HSK 6",
        vocabList: [
          { hanzi: "阐述", pinyin: "chǎnshù", mean: "Xiển thuật - 深刻阐述了文化交融与创新的历史逻辑。" },
          { hanzi: "渊博", pinyin: "yuānbó", mean: "Uyên bác - 展现了极为渊博的跨学科人文底蕴。" },
          { hanzi: "涵义", pinyin: "hányì", mean: "Hàm nghĩa - 剖析古汉语经典词汇的多重哲理涵义。" }
        ]
      },
      {
        title: "3. Bài Tập Tương Tác",
        quiz: {
          question: "Thành ngữ 【持之以恒】 (chí zhī yǐ héng) mang ý nghĩa giáo dục nào?",
          options: [
            { text: "A. Kiên trì, bền bỉ theo đuổi mục tiêu không ngừng nghỉ", correct: true },
            { text: "B. Làm việc tùy hứng, khi vui thì làm", correct: false },
            { text: "C. Hành động vội vã muốn thấy ngay kết quả", correct: false },
            { text: "D. Bỏ dở giữa chừng khi gặp khó khăn", correct: false }
          ],
          explanation: "【持之以恒】 (Trì chi dĩ hằng): Giữ vững ý chí, duy trì hành động lâu dài đến khi đạt thành tựu."
        }
      }
    ]
  },

  stage7: {
    badge: "Chặng 7: Học Thuật",
    title: "Cấu Trúc Luận Văn Khoa Học IMRaD & Bảo Vệ Khóa Luận Học Thuật",
    xpReward: 100,
    sections: [
      {
        title: "1. 4 Khối Cấu Trúc Luận Văn Khoa Học Chuẩn Quốc Tế (IMRaD)",
        content: `
          <ul style="padding-left: 20px; margin: 8px 0; line-height: 1.6;">
            <li><strong>引言 (Yǐnyán - Mở đầu / Dẫn nhập):</strong> Bối cảnh nghiên cứu (研究背景), Khoảng trống lý thuyết (研究空白) và Mục tiêu đề tài.</li>
            <li><strong>研究方法 (Yánjiū fāngfǎ - Phương pháp nghiên cứu):</strong> Thiết kế thực nghiệm (实验设计), Thu thập số liệu (数据采集) và Mô hình hóa.</li>
            <li><strong>结果与讨论 (Jiéguǒ yǔ tǎolùn - Kết quả & Thảo luận):</strong> Trình bày bảng biểu (图表展现), Đối chiếu giả thuyết ban đầu và Phân tích chuyên sâu.</li>
            <li><strong>结论与展望 (Jiélùn yǔ zhǎnwàng - Kết luận & Triển vọng):</strong> Tóm lược thành quả cốt lõi, Hạn chế của nghiên cứu và Hướng nghiên cứu tương lai.</li>
          </ul>
        `
      },
      {
        title: "2. Thuật Ngữ Nghiên Cứu & Bảo Vệ Luận Văn",
        vocabList: [
          { hanzi: "答辩", pinyin: "dábiàn", mean: "Bảo vệ luận án - 顺利通过硕士/博士学位论文答辩。" },
          { hanzi: "假设", pinyin: "jiǎshè", mean: "Giả thuyết - 验证关于复杂系统演进的初始假设。" },
          { hanzi: "范式", pinyin: "fànshì", mean: "Hệ hình paradigm - 深刻重塑跨学科科学研究的基本范式。" }
        ]
      },
      {
        title: "3. Bài Tập Tương Tác",
        quiz: {
          question: "Trong cấu trúc một bài báo khoa học chuẩn (IMRaD), phần nào chịu trách nhiệm đối chiếu kết quả thực nghiệm với giả thuyết ban đầu?",
          options: [
            { text: "A. 结果与讨论 (Results & Discussion / Kết quả & Thảo luận)", correct: true },
            { text: "B. 摘要 (Abstract / Tóm tắt nghiên cứu)", correct: false },
            { text: "C. 参考文献 (References / Danh mục tài liệu tham khảo)", correct: false },
            { text: "D. 致谢 (Acknowledgements / Lời cảm ơn)", correct: false }
          ],
          explanation: "Phần 'Kết quả và Thảo luận' (Results & Discussion) là nơi phân tích sâu sắc các phát hiện thực nghiệm và so sánh với giả thuyết lý luận ban đầu."
        }
      }
    ]
  }
};

export const USER_GUIDE_DATA = {
  roadmap: {
    title: "1. Hướng Dẫn Lộ Trình Học Cá Nhân Hóa (7 Chặng HSK 1 - HSK 6 & Học Thuật)",
    content: `
      <div class="guide-step-card">
        <strong>Mục Đích:</strong>
        <p>Lộ trình học tập được thiết kế phân tầng khoa học và tuần tự qua 7 chặng từ HSK 1, HSK 2, HSK 3, HSK 4, HSK 5, HSK 6 đến Học thuật Luận văn chuyên sâu IMRaD. Dữ liệu tiến độ và XP hoàn toàn riêng biệt cho từng người học.</p>
      </div>
      <div class="guide-step-card">
        <strong>Cách Học:</strong>
        <ol style="padding-left: 20px; line-height: 1.6;">
          <li>Tại tab <em>"Lộ Trình Của Tôi"</em>, bạn sẽ thấy 7 chặng học được đánh số liên tục từ Chặng 1 đến Chặng 7.</li>
          <li>Bấm vào nút <strong>"Học Ngay"</strong> trên chặng đã mở khóa để mở bài học tương tác.</li>
          <li>Đọc phần lý thuyết, bấm nút <strong>"Nghe"</strong> để nghe phát âm chuẩn bản ngữ của các từ vựng cốt lõi.</li>
          <li>Làm bài tập trắc nghiệm củng cố (Mini-Quiz).</li>
          <li>Bấm nút <strong>"Hoàn Thành Bài Học (+XP)"</strong> để kích hoạt bài test nâng cấp. Vượt qua bài test đạt >= 70% để hệ thống tự động mở khóa chặng tiếp theo!</li>
        </ol>
      </div>
    `
  },

  vocab: {
    title: "2. Hướng Dẫn Từ Điển & Sổ Tay Từ Vựng HSK",
    content: `
      <div class="guide-step-card">
        <strong>Kho Từ Vựng Toàn Diện:</strong>
        <p>Hơn 200+ mục từ vựng tinh hoa, phân bổ rõ ràng từ HSK 1, HSK 2, HSK 3, HSK 4, HSK 5, HSK 6 đến Học thuật Luận văn chuyên ngành IMRaD.</p>
      </div>
      <div class="guide-step-card">
        <strong>Cách Tra Cứu &amp; Sử Dụng:</strong>
        <ul style="padding-left: 20px; line-height: 1.6;">
          <li><strong>Bộ lọc cấp độ nhanh:</strong> Bấm vào các nút tròn <em>[Tất Cả], [HSK 1], [HSK 2], [HSK 3], [HSK 4], [HSK 5], [Học Thuật / HSK 6]</em> ở đầu trang để xem ngay các từ vựng theo trình độ.</li>
          <li><strong>Ô tìm kiếm thông minh:</strong> Gõ bất kỳ ký tự chữ Hán, Bính âm Pinyin (có dấu hoặc không dấu), Âm Hán Việt hoặc nghĩa tiếng Việt.</li>
          <li><strong>Lưu Sổ Tay:</strong> Bấm vào nút <em>"Lưu Sổ Tay"</em> trên thẻ từ để lưu vào bộ sưu tập cá nhân. Sau đó, bấm nút <em>"Sổ Tay Của Tôi"</em> để ôn tập lại những từ bạn quan tâm nhất.</li>
          <li><strong>Nghe Phát Âm:</strong> Bấm nút <em>"Nghe"</em> trên mỗi từ để nghe giọng đọc bản ngữ Bắc Kinh chuẩn xác 100%.</li>
          <li><strong>Tập Viết / Luyện Đọc:</strong> Bấm <em>"Tập Viết"</em> để chuyển ngay sang bảng luyện nét chữ đó, hoặc bấm <em>"Luyện Đọc"</em> để thử thách giọng phát âm AI.</li>
        </ul>
      </div>
    `
  },

  srs: {
    title: "3. Hướng Dẫn Ôn Tập Flashcards Thông Minh SM-2",
    content: `
      <div class="guide-step-card">
        <strong>Thuật Toán Khoa Học SuperMemo-2 (SM-2):</strong>
        <p>Hệ thống tự động tính toán khoảng cách lặp lại (Spaced Repetition) dựa trên độ khó và khả năng ghi nhớ của não bộ, giúp ghi nhớ từ vựng vĩnh viễn.</p>
      </div>
      <div class="guide-step-card">
        <strong>Cách Ôn Tập Thẻ:</strong>
        <ol style="padding-left: 20px; line-height: 1.6;">
          <li>Mặt trước hiển thị Chữ Hán to và Âm Hán Việt. Hãy thử nhớ lại Bính âm và Nghĩa tiếng Việt.</li>
          <li><strong>Bấm vào thẻ</strong> để lật mặt sau 3D: Xem Bính âm Pinyin, Nghĩa chi tiết, Bộ thủ, Chiết tự câu chuyện và Câu ví dụ học thuật có nút nghe.</li>
          <li>Bấm một trong 4 mức độ tự đánh giá ở thanh bên dưới:
            <ul style="margin-top: 4px;">
              <li><strong>Quên:</strong> Hệ thống sẽ đưa từ này lặp lại ngay trong ngày mai.</li>
              <li><strong>Khó:</strong> Từ đang nhớ mang máng, tăng khoảng cách nhẹ.</li>
              <li><strong>Tốt:</strong> Đã nhớ rõ ràng, nhân đôi khoảng thời gian ôn tập.</li>
              <li><strong>Dễ:</strong> Rất thuộc, dời lịch ôn tập sang tuần hoặc tháng sau.</li>
            </ul>
          </li>
          <li>Mỗi lượt ôn tập đúng quy trình được cộng ngay <strong>+10 XP</strong>!</li>
        </ol>
      </div>
    `
  },

  writing: {
    title: "4. Hướng Dẫn Luyện Viết Bút Thuận Thư Pháp (米字格)",
    content: `
      <div class="guide-step-card">
        <strong>Phông Khải Thư Viết Tay &amp; Tối Ưu Bút Cảm Ứng:</strong>
        <p>Bảng viết sử dụng phông chữ viết tay Khải Thư chuẩn (LXGW WenKai / KaiTi) kết hợp thu nhận tọa độ tần số cao (240Hz), làm mượt nét cong Bezier và cảm biến lực nhấn/góc nghiêng bút cảm ứng.</p>
      </div>
      <div class="guide-step-card">
        <strong>Hướng Dẫn Số Thứ Tự Nét, Độ Dày &amp; 4 Ngòi Bút:</strong>
        <ul style="padding-left: 20px; line-height: 1.6;">
          <li>Hiển thị trực tiếp số thứ tự nét <strong>1, 2, 3...</strong> và đường nét đứt chỉ hướng cho từng nét cần viết.</li>
          <li>Chọn giữa 4 ngòi bút có hiệu ứng riêng biệt (Bút Bi 0.5mm, Bút Gel 0.7mm, Ngòi Mài Thanh Đậm, Bút Lông Tiểu Khải), tùy chỉnh <strong>thanh trượt độ dày nét</strong> và 3 màu mực.</li>
          <li>Bật <strong>"Chỉ Nhận Bút"</strong> để thoải mái tỳ cổ tay lên màn hình khi viết bằng bút cảm ứng.</li>
          <li>Chuyển đổi giữa <strong>Viết Theo Thứ Tự Nét</strong> và <strong>Kiểm Tra Bút Thuận</strong> để chấm điểm chính xác từng nét.</li>
        </ul>
      </div>
      <div class="guide-step-card">
        <strong>Ba Kiểu Ô Luyện Viết &amp; Vở Luyện Chữ:</strong>
        <ul style="padding-left: 20px; line-height: 1.6;">
          <li><strong>Lưới:</strong> Chuyển đổi luân phiên giữa Mễ tự cách (米), Điền tự cách (田) và Hồi cung cách (回) giúp cân đối trọng tâm chữ.</li>
          <li><strong>Nét Mẫu Bút Thuận:</strong> Xem hoạt họa chạy từng nét đúng quy tắc từ nét đầu tới nét cuối.</li>
          <li><strong>Hoàn Thành:</strong> Lưu ảnh chữ vừa viết vào <em>Vở Luyện Chữ Phiên Này</em> để tự đối chiếu và nhận <strong>+20 XP</strong>.</li>
        </ul>
      </div>
    `
  },

  speech: {
    title: "5. Hướng Dẫn Nghe Phân Biệt Thanh Điệu & Phát Âm AI",
    content: `
      <div class="guide-step-card">
        <strong>Luyện Nghe Phân Biệt 4 Thanh Điệu:</strong>
        <p>Kỹ năng quan trọng hàng đầu của người học tiếng Trung là phân biệt chính xác 4 thanh điệu (55 / 35 / 214 / 51). Chuyển sang mục <em>"Luyện Nghe Phân Biệt 4 Thanh Điệu"</em> để luyện nghe cặp từ tối thiểu ở tốc độ 1.0x hoặc 0.75x.</p>
      </div>
      <div class="guide-step-card">
        <strong>Luyện Phát Âm AI (zh-CN):</strong>
        <ol style="padding-left: 20px; line-height: 1.6;">
          <li>Bấm <strong>"Nghe Giọng Bản Ngữ"</strong> ở tốc độ chuẩn 1.0x hoặc chậm 0.75x.</li>
          <li>Bấm <strong>"Bấm Micro Luyện Đọc"</strong> và phát âm rõ thanh điệu từ mục tiêu.</li>
          <li>Hệ thống phân tích độ khớp (%) và thưởng <strong>+30 XP</strong> khi phát âm chuẩn.</li>
        </ol>
      </div>
    `
  },

  exam: {
    title: "6. Hướng Dẫn Phòng Thi Chuẩn CBT HSK",
    content: `
      <div class="guide-step-card">
        <strong>Kiểm Định Năng Lực Trực Tuyến:</strong>
        <p>Hệ thống cung cấp các đề thi chuẩn HSK (từ HSK 1-2, HSK 3-4 đến HSK 5-6 và Học thuật) mô phỏng chính xác giao diện thi máy tính (CBT - Computer-Based Testing) tại các trường đại học.</p>
      </div>
      <div class="guide-step-card">
        <strong>Giấy Chứng Nhận Thành Tích &amp; In PDF:</strong>
        <ul style="padding-left: 20px; line-height: 1.6;">
          <li>Mỗi đề thi có đồng hồ đếm ngược thời gian làm bài thực tế.</li>
          <li>Sau khi hoàn thành, bấm <strong>"Nộp Bài Chấm Điểm"</strong>: Hệ thống sẽ tự động chấm điểm và xuất Giấy chứng nhận có in họ tên học viên và mã tra cứu bảo mật.</li>
          <li>Bấm nút <strong>"In Chứng Nhận / Lưu PDF"</strong> để in trực tiếp hoặc lưu lại hồ sơ học tập xuất sắc của bạn.</li>
        </ul>
      </div>
    `
  },

  security: {
    title: "7. Quản Lý Hồ Sơ Cá Nhân & Lưu Trữ Lịch Sử Học Tập",
    content: `
      <div class="guide-step-card">
        <strong>Hệ Thống Đa Người Học Độc Lập:</strong>
        <p>Ứng dụng cho phép tạo nhiều hồ sơ học viên trên cùng một thiết bị. Dữ liệu lộ trình học, điểm số bài thi, lịch sử làm bài và sổ tay từ vựng của mỗi người học được lưu trữ độc lập và bảo toàn vĩnh viễn.</p>
      </div>
      <div class="guide-step-card">
        <strong>Cách Quản Lý Hồ Sơ &amp; Sao Lưu Dữ Liệu:</strong>
        <ul style="padding-left: 20px; line-height: 1.6;">
          <li><strong>Đổi Người Học:</strong> Bấm vào thanh thông tin học viên ở góc phải trên cùng để chuyển đổi nhanh giữa các học viên hoặc bấm tạo thêm hồ sơ học viên mới.</li>
          <li><strong>Tùy Biến Avatar &amp; Cấp Độ:</strong> Tại tab <em>"Hồ Sơ &amp; Lịch Sử"</em>, bạn có thể chọn lại Avatar đậm chất văn hóa Trung Hoa và cập nhật mục tiêu học tập.</li>
          <li><strong>Theo Dõi Lịch Sử Thi:</strong> Toàn bộ kết quả bài thi HSK và bài test nâng cấp lộ trình đều được lưu lại kèm điểm số, thời gian và chứng nhận điện tử.</li>
          <li><strong>Sao Lưu Dữ Liệu:</strong> Bấm <strong>"Xuất Dữ Liệu Học Tập (JSON)"</strong> để tải toàn bộ tiến độ, điểm thi và từ vựng về máy tính đề phòng khi đổi trình duyệt hoặc thiết bị mới.</li>
        </ul>
      </div>
    `
  }
};
