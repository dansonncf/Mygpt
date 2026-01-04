/*************************************************
 * 2026 HK3 Roster - ULTIMATE COMPLETE VERSION (FIXED + PATCH)
 * - Fixed: getMonthIndex_ reference error
 * - Fixed: Merge range exceptions (Safe Break)
 * - Feature: Double-row Layout (Top: Code, Bottom: Red)
 * - Feature: Auto Deletion Monitoring & Recovery
 *
 * PATCH (ADD ONLY, 不刪不改舊資料):
 * 1) Training/Leave 錄入後 Dialog 必退：server-side finally 清 DIALOG_OPEN gate
 * 2) Checkbox 100% 彈 Dialog：新增 simple onEdit 只處理 checkbox（避免 installable UI unavailable）
 * 3) 加人同步：不刪舊資料（禁用 deleteRows）
 * 4) Leave 申請後 Summary 必寫回：加 PENDING_ANCHOR_COL 以對齊 merge anchor
 * 5) 排班區刪改已登記 Leave/Training：不彈修改/取消，直接復原舊值（保護舊資料）
 **************************************************/

/************ GLOBAL ************/
var YEAR = 2026;
var MONTH_NAMES = [
  'JAN 2026', 'FEB 2026', 'MAR 2026', 'APR 2026',
  'MAY 2026', 'JUN 2026', 'JUL 2026', 'AUG 2026',
  'SEPT 2026', 'OCT 2026', 'NOV 2026', 'DEC 2026'
];
var MONTH_ABBR = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sept','Oct','Nov','Dec'];
var STAFF_CONFIG_SHEET = 'StaffConfig';
var PUBLIC_HOLIDAY_SHEET = '2026年公眾假期';
var PUBLIC_HOLIDAY_SHEET_ALT = '2026香港公眾假期';
var NOTE_ANNUAL_PREFIX = 'ALM_SRC=ANNUAL';
var NOTE_TRAINING_PREFIX = 'Training:';
var LEAVE_CODES_FOR_NOTIFY = ['AL','RD','PH','CCL','PCL','SL','BL','OL','CBD','ML','CL'];
var DEBUG_MODE = false; // 設為 false 可減少 console.log 輸出
var DEFAULT_TRAINING_REMINDER_HOUR = 20; // 預設晚上8點發送課堂提醒

/************ STAFF CONFIG COLS ************/
var STAFF_CONFIG = {
  FIRST_ROW: 2,
  COL_SORT: 1,
  COL_TITLE: 2,
  COL_STAFF_CODE: 3,
  COL_STAFF_NAME: 4,
  COL_STAFF_FIGURE: 5,
  COL_EMAIL: 6,
  COL_NOTIFICATION: 7,
  COL_DUTY_SHOP: 8,
  COL_JOIN_DATE: 9,
  COL_SHOW: 10  // J 欄 - show? (是否顯示在排班表)
};

/************ ROSTER BLOCKS ************/
var ROSTER = {
  COL_DAY_START: 4,  // D 欄開始
  COL_DAY_END: 34,   // AH 欄結束
  COL_NAME: 2,       // B 欄 - 名稱（全局常量，修正缺失）
  COL_CODE: 3,       // C 欄 - 代號（全局常量，修正缺失）
  MONTH_SELECTOR_A1: 'D1',  // 月份選擇器（D1:H1 跨欄置中）
  MONTH_SELECTOR_RANGE: 'D1:H1',  // 月份選擇器範圍（跨欄置中）
  
  // 標題行配置
  HEADER: {
    MONTH_ROW: 1,        // B1:AH1 - 月份
    HOLIDAY_ROW: 2,      // D2:AH2 - 假期名
    DAY_ROW: 3,          // D3:AH3 - 日子
    WEEKDAY_ROW: 4,      // D4:AH4 - 星期
    AM_ROW: 5,           // D5:AH5 - AM
    PM_ROW: 6,           // D6:AH6 - PM
    ON_DUTY_ROW: 7,      // D7:AH7 - on duty
    OFF_ROW: 8,          // D8:AH8 - OFF
    BLANK_ROW: 9         // A9:AH9 - 空白行
  },
  
  // LG 排班區：每人佔 2 行（名稱行 + 空白行）
  // Row 10: Bryan Kwong (Title A10, Name B10, Code C10, Roster D10:AH10)
  // Row 11: Bryan Kwong 空白行 (B11:AH11)
  // Row 12: Simon Yau (Title A12, Name B12, Code C12, Roster D12:AH12)
  // Row 13: Simon Yau 空白行 (B13:AH13)
  // ... 如此類推
  // Row 33: Anisa 空白行
  // Row 34: 分隔空白行
  // Row 35-40: LG 每日上班人數（FORMULA 控制）
  // Row 41: 分隔空白行
  LG: { 
    FIRST_ROW: 10,      // Bryan Kwong 開始（Row 10）
    LAST_ROW: 33,       // Anisa 空白行（Row 33）
    STEP: 2,            // 每人佔 2 行
    COL_TITLE: 1,       // A 欄 - Title
    COL_NAME: 2,        // B 欄 - 名稱
    COL_CODE: 3         // C 欄 - 代號
  },
  
  // RFWT 排班區：Row 42 起，A43:AH48 為 RFWT 班表
  // Row 49: 空白分隔
  RFWT: { 
    FIRST_ROW: 43,      // RFWT 第一個員工（Row 43）
    LAST_ROW: 48,       // RFWT 最後一行（Row 48）
    STEP: 2,            // 每人佔 2 行
    COL_TITLE: 1,       // A 欄 - Title
    COL_NAME: 2,        // B 欄 - 名稱
    COL_CODE: 3         // C 欄 - 代號
  }
};

/************ ANNUAL / TRAINING 版面設定 (新版版面) ************/
var ALM_CONFIG = {
  STAFF_FIRST_ROW: 10,  // 從 Bryan Kwong 開始（Row 10）
  STAFF_NAME_COL: 2,  // B 欄 - 名稱
  STAFF_CODE_COL: 3,  // C 欄 - 代號
  
  // Training 區（課堂/培訓/會議）
  // D55:O55 - 標題行
  // D56:O56 - 跨欄至中有一個勾選方格置中
  // D70:O70 - 最後一格位（同樣設定）
  TRAIN_ROW_START:  55,  // 標題行
  TRAIN_ROW_END:    70,  // 最後一行
  TRAIN_COL_START:  4,   // D 欄
  TRAIN_COL_END:    15,  // O 欄
  TRAIN_CHECKBOX_ROW: 56, // 第一行勾選方格
  
  // Leave 區（假期申請區）
  // Q57:AF57 - 標題行
  // Q58:AF58 - 第一行數據開始
  // 每個月份佔兩行，每行3個slot（每個slot 5欄寬）
  // JAN: R58:V58 | W58:AA58 | AB58:AF58 | R59:V59 | W59:AA59 | AB59:AF59
  // FEB: R60:V60 | W60:AA60 | AB60:AF60 | R61:V61 | W61:AA61 | AB61:AF61
  // 如此類推，每個月份兩行，共12個月 = 24行
  ANNUAL_ROW_START: 57,  // 標題行
  ANNUAL_ROW_END:   81,  // 最後一行（12個月 x 2行 = 24行，58+23=81）
  ANNUAL_LABEL_COL: 17,  // Q 欄 - 月份標籤欄
  ANNUAL_COL_START: 18,  // R 欄 - 第一組開始
  ANNUAL_SLOT_WIDTH: 5,  // 每個 slot 寬度（統一為 5 欄）
  // 三個 slot 的 anchor columns（每行3個slot）:
  // Slot 1: R (18), Slot 2: W (23), Slot 3: AB (28)
  // 每個月份有兩行，所以每個月份有6個slot
  ANNUAL_ANCHORS: [18, 23, 28]  // R, W, AB
};

/************ NOTIFICATION SETTINGS (修正缺失的變量) ************/
var DEFAULT_TRAINING_REMINDER_HOUR = 20; // 預設晚上8點發送課堂提醒

/************ UI SAFE ************/
function safeGetUi_() { try { return SpreadsheetApp.getUi(); } catch (e) { return null; } }
function safeToast_(msg, title, sec) { try { SpreadsheetApp.getActive().toast(msg, title || '系統通知', sec || 3); } catch(e){} }
function normalizeStaffCode_(x) { return String(x || '').trim().toUpperCase(); }
function parseDate_(v) {
  if (!v) return null;
  if (Object.prototype.toString.call(v) === '[object Date]') return v;
  var s = String(v).trim();
  if (!s) return null;
  var d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

/*************************************************
 * PATCH START: Dialog Gate Utilities (ADD ONLY)
 *************************************************/
function clearDialogGate_() {
  try { CacheService.getDocumentCache().remove('DIALOG_OPEN'); } catch(e) {}
}
function markSystemEdit_(sec) {
  try { CacheService.getDocumentCache().put('SYSTEM_EDIT', '1', sec || 2); } catch(e) {}
}
/*************************************************
 * PATCH END: Dialog Gate Utilities
 *************************************************/

/*************************************************
 * MENUS
 *************************************************/
/**
 * onOpen 觸發器 - 快速建立選單（不執行任何重工操作）
 */
function onOpen(e) {
  try {
    buildMenus_();
    // B3 是唯一選擇月份的儲存格，不再設置 D1:H1 月份選擇器
  } catch(err) {
    // 如果選單建立失敗，不影響試算表開啟
    console.error('buildMenus_ error: ' + err.message);
  }
}

// 已移除：setupMonthSelectorForAllSheets_ 函數（B3 是唯一選擇月份的儲存格）


// 已移除：setupMonthSelector 函數（B3 是唯一選擇月份的儲存格）

/**
 * 建立選單（優化版本，快速執行）
 */
/**
 * 預覽 Email 內容
 */
function previewEmailContent() {
  try {
    var ui = safeGetUi_();
    if (!ui) {
      safeToast_('UI 不可用', '錯誤', 3);
      return;
    }
    
    var emailData = {
      rosterPDF: null,
      changeNotifications: [],
      trainingReminders: []
    };
    
    // 1. 預覽排班表PDF Email
    try {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var sheet = ss.getActiveSheet();
      var sheetName = sheet.getName();
      var monthIdx = getMonthIndex_(sheetName);
      
      if (monthIdx >= 0) {
        var staff = getStaffFromConfig_();
        var recipients = [];
        staff.forEach(function(s){
          if (s.email && s.email.trim()) {
            recipients.push(s.email.trim());
          }
        });
        
        var subject = sheetName + ' 排班表';
        var body = '各位同事，\n\n下一個月的更表已經確認，如有任何更改或查詢，請向主管聯絡。\n\n附件為 ' + sheetName + ' 的排班表。';
        
        // 生成PDF並創建 Google Drive 查看器 URL
        var pdfBlob = null;
        var pdfViewerUrl = null;
        try {
          pdfBlob = generateRosterPDF_(sheet, sheetName);
          if (pdfBlob) {
            // 創建臨時 Google Drive 文件並獲取查看器 URL
            try {
              var tempFile = DriveApp.createFile(pdfBlob);
              tempFile.setName('臨時預覽_' + sheetName + '_' + Utilities.getUuid() + '.pdf');
              // 設置為任何人可查看（僅用於預覽）
              tempFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
              pdfViewerUrl = 'https://drive.google.com/file/d/' + tempFile.getId() + '/preview';
              
              // 將文件 ID 存儲在 ScriptProperties 中，以便稍後清理
              var props = PropertiesService.getScriptProperties();
              var existingFiles = props.getProperty('TEMP_PDF_FILES') || '[]';
              var fileList = JSON.parse(existingFiles);
              fileList.push({
                fileId: tempFile.getId(),
                createdAt: new Date().getTime()
              });
              props.setProperty('TEMP_PDF_FILES', JSON.stringify(fileList));
            } catch(e) {
              console.warn('創建 Google Drive 文件失敗: ' + e.message);
              pdfViewerUrl = null;
            }
          }
        } catch(e) {
          console.warn('生成PDF預覽失敗: ' + e.message);
        }
        
        emailData.rosterPDF = {
          monthName: sheetName,
          recipients: recipients,
          subject: subject,
          body: body,
          pdfViewerUrl: pdfViewerUrl  // Google Drive 查看器 URL
        };
      }
    } catch(e) {
      console.warn('預覽排班表PDF失敗: ' + e.message);
    }
    
    // 2. 預覽變更通知 Email
    try {
      var props = PropertiesService.getScriptProperties();
      var today = new Date().toDateString();
      
      for (var i = 0; i < MONTH_NAMES.length; i++) {
        var monthName = MONTH_NAMES[i];
        var changeKey = 'ROSTER_CHANGE_' + monthName + '_' + today;
        var changesStr = props.getProperty(changeKey);
        
        if (changesStr) {
          var changes = JSON.parse(changesStr);
          if (changes.length > 0) {
            var previewEmails = generateChangeNotificationPreview_(monthName, changes);
            // 為每個變更通知添加月份信息和PDF（如果需要）
            previewEmails.forEach(function(email) {
              email.monthName = monthName;
              // 生成PDF並轉換為base64，用於在預覽中顯示
              try {
                var ss = SpreadsheetApp.getActiveSpreadsheet();
                var sheet = ss.getSheetByName(monthName);
                if (sheet) {
                  var pdfBlob = generateRosterPDF_(sheet, monthName);
                  if (pdfBlob) {
                    email.pdfBase64 = Utilities.base64Encode(pdfBlob.getBytes());
                  }
                }
              } catch(e) {
                console.warn('為變更通知生成PDF預覽失敗: ' + e.message);
              }
            });
            emailData.changeNotifications = emailData.changeNotifications.concat(previewEmails);
          }
        }
      }
    } catch(e) {
      console.warn('預覽變更通知失敗: ' + e.message);
    }
    
    // 3. 預覽課堂提醒 Email
    try {
      var now = new Date();
      var settings = getNotificationSettings_();
      var advanceDays = settings.advanceDays || 3;
      
      var datesToCheck = [];
      for (var i = 0; i < advanceDays; i++) {
        var futureDate = new Date(now);
        futureDate.setDate(futureDate.getDate() + i);
        datesToCheck.push({
          date: futureDate,
          dateStr: Utilities.formatDate(futureDate, Session.getScriptTimeZone(), 'yyyy-MM-dd'),
          daysAhead: i
        });
      }
      
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var allTrainingReminders = [];
      
      datesToCheck.forEach(function(dateInfo) {
        var monthIdx = dateInfo.date.getMonth();
        var monthName = MONTH_NAMES[monthIdx];
        var sheet = ss.getSheetByName(monthName);
        if (!sheet) return;
        
        var L = detectActivityLayout_(sheet);
        if (!L) return;
        
        for (var r = L.trainingRowStart; r <= L.trainingRowEnd; r++) {
          var cell = sheet.getRange(r, L.trainingColStart);
          var note = String(cell.getNote() || '').trim();
          
          if (note.indexOf(NOTE_TRAINING_PREFIX) === 0) {
            var dateMatch = note.match(/Date:\s*(\d{4}-\d{2}-\d{2})/);
            if (dateMatch && dateMatch[1] === dateInfo.dateStr) {
              var nameMatch = note.match(/Training:\s*([^\n]+)/);
              var timeMatch = note.match(/TimeStart:\s*([^\n]+)/);
              var timeEndMatch = note.match(/TimeEnd:\s*([^\n]+)/);
              var locationMatch = note.match(/Location:\s*([^\n]+)/);
              var staffMatch = note.match(/Staff:\s*([^\n]+)/);
              
              if (staffMatch) {
                var staffCodes = staffMatch[1].split('/').map(function(s){ return normalizeStaffCode_(s.trim()); });
                
                var timeFormatted = '';
                if (timeMatch) {
                  var timeStart = timeMatch[1].trim();
                  var timeEnd = timeEndMatch ? timeEndMatch[1].trim() : '';
                  
                  var formatTime = function(t) {
                    if (!t) return '';
                    t = String(t).trim();
                    if (t.length === 4 && !t.includes(':')) {
                      return t.substring(0, 2) + ':' + t.substring(2);
                    }
                    return t;
                  };
                  
                  timeFormatted = formatTime(timeStart);
                  if (timeEnd) {
                    timeFormatted += '-' + formatTime(timeEnd);
                  }
                }
                
                allTrainingReminders.push({
                  name: nameMatch ? nameMatch[1] : '課堂',
                  time: timeFormatted,
                  location: locationMatch ? locationMatch[1] : '',
                  staffCodes: staffCodes,
                  date: dateInfo.dateStr,
                  daysAhead: dateInfo.daysAhead,
                  monthName: monthName  // 添加月份信息
                });
              }
            }
          }
        }
      });
      
      if (allTrainingReminders.length > 0) {
        var previewEmails = generateTrainingReminderPreview_(allTrainingReminders);
        // 為每個課堂提醒添加月份信息和PDF（如果需要）
        previewEmails.forEach(function(email) {
          // 從email中提取月份信息（如果有的話）
          var monthName = email.monthName;
          if (!monthName && email.date) {
            // 從日期中提取月份
            try {
              var dateObj = new Date(email.date);
              var monthIdx = dateObj.getMonth();
              monthName = MONTH_NAMES[monthIdx];
            } catch(e) {
              console.warn('無法從日期提取月份: ' + e.message);
            }
          }
          
          if (monthName) {
            email.monthName = monthName;
            // 生成PDF並轉換為base64，用於在預覽中顯示
            try {
              var ss = SpreadsheetApp.getActiveSpreadsheet();
              var sheet = ss.getSheetByName(monthName);
              if (sheet) {
                var pdfBlob = generateRosterPDF_(sheet, monthName);
                if (pdfBlob) {
                  email.pdfBase64 = Utilities.base64Encode(pdfBlob.getBytes());
                }
              }
            } catch(e) {
              console.warn('為課堂提醒生成PDF預覽失敗: ' + e.message);
            }
          }
        });
        emailData.trainingReminders = previewEmails;
      }
    } catch(e) {
      console.warn('預覽課堂提醒失敗: ' + e.message);
    }
    
    // 顯示預覽對話框
    var template = HtmlService.createTemplateFromFile('EmailPreviewDialog');
    template.emailData = emailData;
    
    ui.showModalDialog(
      template.evaluate().setWidth(900).setHeight(700),
      'Email 預覽與發送'
    );
  } catch(e) {
    console.error('previewEmailContent error: ' + e.message);
    safeToast_('預覽失敗: ' + e.message, '錯誤', 5);
  }
}

/**
 * 刪除臨時PDF預覽文件
 * @param {Array<String>} fileIdsToDelete - 要刪除的文件ID列表（可選，如果不提供則刪除所有）
 */
function deleteTempPDFFiles_(fileIdsToDelete) {
  try {
    var props = PropertiesService.getScriptProperties();
    var existingFiles = props.getProperty('TEMP_PDF_FILES') || '[]';
    var fileList = JSON.parse(existingFiles);
    
    if (!fileList || fileList.length === 0) {
      return { deleted: 0, errors: [] };
    }
    
    var deleted = 0;
    var errors = [];
    var remainingFiles = [];
    
    fileList.forEach(function(fileInfo) {
      var shouldDelete = false;
      
      if (fileIdsToDelete && fileIdsToDelete.length > 0) {
        // 只刪除指定的文件
        shouldDelete = fileIdsToDelete.indexOf(fileInfo.fileId) !== -1;
      } else {
        // 刪除所有文件
        shouldDelete = true;
      }
      
      if (shouldDelete) {
        try {
          var file = DriveApp.getFileById(fileInfo.fileId);
          if (file) {
            file.setTrashed(true); // 移到垃圾桶
            deleted++;
            if (DEBUG_MODE) console.log('已刪除臨時PDF文件: ' + fileInfo.fileId);
          }
        } catch(e) {
          // 文件可能已經被刪除或不存在
          console.warn('刪除臨時PDF文件失敗: ' + fileInfo.fileId + ', ' + e.message);
          errors.push({ fileId: fileInfo.fileId, error: e.message });
        }
      } else {
        // 保留此文件
        remainingFiles.push(fileInfo);
      }
    });
    
    // 更新屬性（只保留未刪除的文件）
    if (fileIdsToDelete && fileIdsToDelete.length > 0) {
      props.setProperty('TEMP_PDF_FILES', JSON.stringify(remainingFiles));
    } else {
      // 刪除所有文件，清空列表
      props.deleteProperty('TEMP_PDF_FILES');
    }
    
    return { deleted: deleted, errors: errors };
  } catch(e) {
    console.error('deleteTempPDFFiles_ error: ' + e.message);
    return { deleted: 0, errors: [{ error: e.message }] };
  }
}

/**
 * 從預覽對話框發送單個 Email
 * @param {Object} emailInfo - 編輯後的email信息 {recipients, subject, body, emailType, emailIndex}
 * @param {Object} originalEmail - 原始email數據（用於獲取PDF等附件）
 */
function sendEmailFromPreview(emailInfo, originalEmail) {
  try {
    if (!emailInfo || !emailInfo.recipients || emailInfo.recipients.length === 0) {
      throw new Error('請輸入收件人Email');
    }
    
    if (!emailInfo.subject) {
      throw new Error('請輸入主旨');
    }
    
    if (!emailInfo.body) {
      throw new Error('請輸入內容');
    }
    
    var attachments = [];
    
    // 如果是排班表PDF Email，需要生成PDF並附加
    if (emailInfo.emailType === 'rosterPDF' && originalEmail && originalEmail.monthName) {
      try {
        var ss = SpreadsheetApp.getActiveSpreadsheet();
        var sheet = ss.getSheetByName(originalEmail.monthName);
        if (sheet) {
          var pdfBlob = generateRosterPDF_(sheet, originalEmail.monthName);
          if (pdfBlob) {
            attachments.push(pdfBlob);
          }
        }
      } catch(e) {
        console.warn('生成PDF附件失敗: ' + e.message);
        // 繼續發送，但不附加PDF
      }
    }
    
    // 發送Email
    MailApp.sendEmail({
      to: emailInfo.recipients.join(','),
      subject: emailInfo.subject,
      body: emailInfo.body,
      attachments: attachments
    });
    
    // 發送成功後，刪除臨時PDF預覽文件
    try {
      var fileIdsToDelete = [];
      // 從原始數據中獲取文件ID（適用於所有類型的Email）
      if (originalEmail && originalEmail.pdfViewerUrl) {
        // 從 viewer URL 中提取文件ID
        var match = originalEmail.pdfViewerUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)\//);
        if (match && match[1]) {
          fileIdsToDelete.push(match[1]);
        }
      }
      
      if (fileIdsToDelete.length > 0) {
        deleteTempPDFFiles_(fileIdsToDelete);
        if (DEBUG_MODE) console.log('已刪除 ' + fileIdsToDelete.length + ' 個臨時PDF預覽文件');
      }
    } catch(e) {
      console.warn('刪除臨時PDF文件失敗: ' + e.message);
      // 不影響發送結果
    }
    
    return { success: true, message: 'Email 已成功發送' };
  } catch(e) {
    console.error('sendEmailFromPreview error: ' + e.message);
    throw e;
  }
}

/**
 * 預覽連續工作警告 Email（打開 PDF 預覽對話框）
 * @param {Object} warningData - 警告數據 {staffName, consecutiveDays, startDay, monthName, monthIdx, staffRow, sheetName}
 */
function previewConsecutiveWorkingDaysEmail(warningData) {
  try {
    if (!warningData || !warningData.staffName) {
      throw new Error('缺少警告數據');
    }
    
    var ui = safeGetUi_();
    if (!ui) {
      throw new Error('UI 不可用');
    }
    
    // 獲取員工的 Email
    var maps = buildStaffMaps_();
    var staff = null;
    
    // 從工作表獲取員工代號
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(warningData.sheetName);
    if (sheet && warningData.staffRow) {
      // COL_CODE 在 LG 和 RFWT 中都是 3（C欄）
      var staffCode = sheet.getRange(warningData.staffRow, ROSTER.LG.COL_CODE).getValue();
      if (staffCode) {
        var fig = normalizeStaffCode_(staffCode);
        staff = maps.byFigure[fig];
      }
    }
    
    // 如果無法從工作表獲取，嘗試從名稱匹配
    if (!staff) {
      var allStaff = getStaffFromConfig_();
      staff = allStaff.find(function(s) {
        return s.staffName === warningData.staffName;
      });
    }
    
    if (!staff || !staff.email || !staff.email.trim()) {
      throw new Error('無法找到員工的 Email 地址：' + warningData.staffName);
    }
    
    // 構建 Email 內容
    var subject = '⚠️ 連續工作警告 - ' + warningData.monthName;
    var body = warningData.staffName + '：\n\n';
    body += '系統檢測到您的排班安排中，有連續工作 ' + warningData.consecutiveDays + ' 天的情況。\n\n';
    body += '詳細資訊：\n';
    body += '- 月份：' + warningData.monthName + '\n';
    body += '- 開始日期：' + warningData.startDay + ' 日\n';
    body += '- 連續工作天數：' + warningData.consecutiveDays + ' 天\n\n';
    body += '根據勞工法規，連續工作超過 5 天可能違反相關規定。\n';
    body += '建議您與主管聯繫，調整排班安排。\n\n';
    body += '如有任何疑問，請與主管聯絡。\n\n';
    body += '此為自動發送，請勿回覆。';
    
    // 生成排班表 PDF（用於預覽和附件）
    var pdfBlob = null;
    var pdfViewerUrl = null;
    try {
      if (sheet) {
        pdfBlob = generateRosterPDF_(sheet, warningData.sheetName);
        if (pdfBlob) {
          // 創建臨時 Google Drive 文件並獲取查看器 URL
          try {
            var tempFile = DriveApp.createFile(pdfBlob);
            tempFile.setName('臨時預覽_' + warningData.sheetName + '_' + Utilities.getUuid() + '.pdf');
            // 設置為任何人可查看（僅用於預覽）
            tempFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
            pdfViewerUrl = 'https://drive.google.com/file/d/' + tempFile.getId() + '/preview';
            
            // 將文件 ID 存儲在 ScriptProperties 中，以便稍後清理
            var props = PropertiesService.getScriptProperties();
            var existingFiles = props.getProperty('TEMP_PDF_FILES') || '[]';
            var fileList = JSON.parse(existingFiles);
            fileList.push({
              fileId: tempFile.getId(),
              createdAt: new Date().getTime()
            });
            props.setProperty('TEMP_PDF_FILES', JSON.stringify(fileList));
          } catch(e) {
            console.warn('創建 Google Drive 文件失敗: ' + e.message);
            // 如果失敗，回退到 base64（雖然可能被 Chrome 封鎖）
            pdfViewerUrl = null;
          }
        }
      }
    } catch(e) {
      console.warn('生成PDF預覽失敗: ' + e.message);
    }
    
    // 構建 Email 預覽數據
    var emailData = {
      consecutiveWorkingDays: {
        recipients: [staff.email.trim()],
        subject: subject,
        body: body,
        pdfViewerUrl: pdfViewerUrl,
        monthName: warningData.sheetName,
        warningData: warningData
      }
    };
    
    // 顯示預覽對話框
    var template = HtmlService.createTemplateFromFile('EmailPreviewDialog');
    template.emailData = emailData;
    
    ui.showModalDialog(
      template.evaluate().setWidth(900).setHeight(700),
      '⚠️ 連續工作警告 Email 預覽'
    );
    
    return { success: true, message: '預覽對話框已打開' };
  } catch(e) {
    console.error('previewConsecutiveWorkingDaysEmail error: ' + e.message);
    throw e;
  }
}

/**
 * 發送連續工作警告 Email（從預覽對話框調用）
 * @param {Object} emailInfo - 編輯後的email信息 {recipients, subject, body}
 * @param {Object} originalEmail - 原始email數據（包含 warningData 和 monthName）
 */
function sendConsecutiveWorkingDaysEmail(emailInfo, originalEmail) {
  try {
    if (!emailInfo || !emailInfo.recipients || emailInfo.recipients.length === 0) {
      throw new Error('請輸入收件人Email');
    }
    
    if (!emailInfo.subject) {
      throw new Error('請輸入主旨');
    }
    
    if (!emailInfo.body) {
      throw new Error('請輸入內容');
    }
    
    // 再次確認是否發送
    var ui = SpreadsheetApp.getUi();
    if (ui) {
      var warningData = originalEmail && originalEmail.warningData ? originalEmail.warningData : null;
      var confirmMsg = '確定要發送連續工作警告 Email 嗎？\n\n';
      confirmMsg += '收件人：' + emailInfo.recipients.join(', ') + '\n';
      confirmMsg += '主旨：' + emailInfo.subject + '\n\n';
      if (warningData) {
        confirmMsg += '內容：連續工作 ' + warningData.consecutiveDays + ' 天（從 ' + warningData.startDay + ' 日開始）\n\n';
      }
      confirmMsg += '點擊「確定」將立即發送 Email。';
      
      var response = ui.alert('確認發送 Email', confirmMsg, ui.ButtonSet.OK_CANCEL);
      if (response !== ui.Button.OK) {
        return { success: false, message: '用戶取消發送' };
      }
    }
    
    var attachments = [];
    
    // 如果有 PDF，生成並附加
    if (originalEmail && originalEmail.monthName) {
      try {
        var ss = SpreadsheetApp.getActiveSpreadsheet();
        var sheet = ss.getSheetByName(originalEmail.monthName);
        if (sheet) {
          var pdfBlob = generateRosterPDF_(sheet, originalEmail.monthName);
          if (pdfBlob) {
            attachments.push(pdfBlob);
          }
        }
      } catch(e) {
        console.warn('生成PDF附件失敗: ' + e.message);
        // 繼續發送，但不附加PDF
      }
    }
    
    // 發送 Email
    MailApp.sendEmail({
      to: emailInfo.recipients.join(','),
      subject: emailInfo.subject,
      body: emailInfo.body,
      attachments: attachments
    });
    
    // 發送成功後，刪除臨時PDF預覽文件
    try {
      var fileIdsToDelete = [];
      if (originalEmail && originalEmail.pdfViewerUrl) {
        // 從 viewer URL 中提取文件ID
        var match = originalEmail.pdfViewerUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)\//);
        if (match && match[1]) {
          fileIdsToDelete.push(match[1]);
        }
      }
      
      if (fileIdsToDelete.length > 0) {
        deleteTempPDFFiles_(fileIdsToDelete);
      }
    } catch(e) {
      console.warn('刪除臨時PDF文件失敗: ' + e.message);
      // 不影響發送結果
    }
    
    var recipientName = originalEmail && originalEmail.warningData ? originalEmail.warningData.staffName : emailInfo.recipients[0];
    console.log('已發送連續工作警告 Email 給 ' + recipientName);
    return { success: true, message: 'Email 已成功發送' };
  } catch(e) {
    console.error('sendConsecutiveWorkingDaysEmail error: ' + e.message);
    throw e;
  }
}

/**
 * 從預覽對話框發送所有 Email
 * @param {Array} emailsToSend - 要發送的email列表 [{emailInfo, originalEmail}, ...]
 */
function sendAllEmailsFromPreview(emailsToSend) {
  try {
    if (!emailsToSend || emailsToSend.length === 0) {
      throw new Error('沒有可發送的 Email');
    }
    
    var sent = 0;
    var failed = 0;
    var errors = [];
    
    var allFileIdsToDelete = []; // 收集所有要刪除的文件ID
    
    emailsToSend.forEach(function(item, idx) {
      try {
        sendEmailFromPreview(item.emailInfo, item.originalEmail);
        sent++;
        
        // 收集文件ID（sendEmailFromPreview 內部會刪除，但這裡也收集以便批量清理）
        if (item.originalEmail && item.originalEmail.pdfViewerUrl) {
          var match = item.originalEmail.pdfViewerUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)\//);
          if (match && match[1] && allFileIdsToDelete.indexOf(match[1]) === -1) {
            allFileIdsToDelete.push(match[1]);
          }
        }
      } catch(e) {
        failed++;
        errors.push('Email #' + (idx + 1) + ': ' + e.message);
        console.error('發送 Email #' + (idx + 1) + ' 失敗: ' + e.message);
      }
    });
    
    // 批量刪除所有臨時PDF文件（確保清理）
    if (allFileIdsToDelete.length > 0) {
      try {
        deleteTempPDFFiles_(allFileIdsToDelete);
        console.log('批量刪除 ' + allFileIdsToDelete.length + ' 個臨時PDF預覽文件');
      } catch(e) {
        console.warn('批量刪除臨時PDF文件失敗: ' + e.message);
      }
    }
    
    if (failed > 0) {
      throw new Error('已發送 ' + sent + ' 封，失敗 ' + failed + ' 封。錯誤：' + errors.join('; '));
    }
    
    return { success: true, sent: sent, message: '已成功發送 ' + sent + ' 封 Email' };
  } catch(e) {
    console.error('sendAllEmailsFromPreview error: ' + e.message);
    throw e;
  }
}

function buildMenus_() {
  try {
    var ui = safeGetUi_();
    if (!ui) return;
    
    // 一次性建立所有選單，減少 UI 操作
    var systemMenu = ui.createMenu(' 🧱  系統');
    systemMenu.addItem(' ✅  建立/修復 觸發器', 'setupTriggers');
    systemMenu.addItem(' 🔍  檢查觸發器狀態', 'checkTriggerStatus');
    systemMenu.addSeparator();
    systemMenu.addItem(' 🔄  增量同步 StaffConfig (所有月份)', 'syncStaffToAllMonths');
    systemMenu.addItem(' 📄  更新 StaffConfig (僅當前頁面)', 'syncStaffToCurrentSheet');
    systemMenu.addItem(' 🧩  初始化活動區', 'initActivityArea');
    
    var leaveTrainingMenu = ui.createMenu(' 📅  Leave / Training');
    leaveTrainingMenu.addItem('打開 Leave 表單', 'showLeaveDialog');
    leaveTrainingMenu.addItem('打開 Training 表單', 'showTrainingDialog');
    leaveTrainingMenu.addSeparator();
    leaveTrainingMenu.addItem('初始化 Training 區', 'initTrainingArea');
    leaveTrainingMenu.addItem('初始化 Leave 區', 'initLeaveArea');
    
    var summaryMenu = ui.createMenu(' 📊  假期總表');
    summaryMenu.addItem(' 📅  重建當前月份 → 假期總表', 'updateCurrentMonthToSummary');
    summaryMenu.addItem(' 🔄  重建全年 → 假期總表', 'updateLeaveSummaryWithDates');
    
    var emailMenu = ui.createMenu(' 📧  Email');
    emailMenu.addItem(' 📤  發送本月排班表 PDF', 'emailCurrentMonthRosterInitial');
    emailMenu.addItem(' 👁️  預覽 Email 內容', 'previewEmailContent');
    emailMenu.addItem(' 🔓  解鎖排班表', 'unlockRoster');
    emailMenu.addItem(' ⚙️  通知設置', 'showNotificationSettings');
    emailMenu.addSeparator();
    emailMenu.addItem(' 🔎  查看已排定通知', 'showScheduledEmailNotifications');
    emailMenu.addItem(' 🧹  取消所有通知', 'cancelScheduledEmailNotifications');
    
    var pdfMenu = ui.createMenu(' 📄  PDF');
    pdfMenu.addItem(' 👀  查看當前月份 PDF', 'viewCurrentMonthPDF');
    
    var rosterMenu = ui.createMenu(' 🧱  排班管理系統');
    rosterMenu.addItem(' 👉  新增同事 (至 StaffConfig)', 'showAddStaffDialog');
    rosterMenu.addSeparator();
    rosterMenu.addItem(' 🔄  同步 StaffConfig (所有月份)', 'syncStaffToAllMonths');
    rosterMenu.addItem(' 📄  更新 StaffConfig (僅當前頁面)', 'syncStaffToCurrentSheet');
    
    var mobileMenu = ui.createMenu(' 📱  手機管理');
    mobileMenu.addItem(' ✅  提交 Mobile_Admin 表單', 'processMobileAdminForm');
    
    // 一次性添加到 UI（減少 UI 更新次數）
    systemMenu.addToUi();
    leaveTrainingMenu.addToUi();
    summaryMenu.addToUi();
    emailMenu.addToUi();
    pdfMenu.addToUi();
    rosterMenu.addToUi();
    mobileMenu.addToUi();
  } catch(err) {
    console.error('buildMenus_ error: ' + err.message);
    // 如果選單建立失敗，不影響試算表使用
  }
}

// 已移除：updateCalendarFromSelector 函數（B3 是唯一選擇月份的儲存格）

/*************************************************
 * TRIGGERS
 *************************************************/

/**
 * PATCH: Simple onEdit (UI-stable) - 只處理 Training/Leave checkbox 入口
 * - 其他重工仍由 installable onEditInstalled_ 負責（避免大量 UI/timeout）
 */
function onEdit(e) {
  if (!e || !e.range) return;
  if (String(e.value) !== 'TRUE') return;

  var sh = e.range.getSheet();
  if (getMonthIndex_(sh.getName()) === -1) return;

  // avoid loop from programmatic setValue(false)
  try {
    var cache = CacheService.getDocumentCache();
    if (cache.get('SYSTEM_EDIT') === '1') return;
    if (cache.get('DIALOG_OPEN') === '1') {
      markSystemEdit_(2);
      try { e.range.setValue(false); } catch(_) {}
      safeToast_('已有表單開緊，請先完成/關閉。', '提示', 4);
      return;
    }
  } catch(_) {}

  var eff = getEffectiveCell_(e.range);
  var L = detectActivityLayout_(sh);
  if (!L) return;

  var r = eff.getRow(), c = eff.getColumn();
  var inTraining = (r >= L.trainingRowStart && r <= L.trainingRowEnd && c === L.trainingColStart);

  var inLeave = false;
  if (r >= L.leaveRowStart && r <= L.leaveRowEnd) {
    var slotWidth = L.leaveSlotWidth || 5;  // 所有 slot 統一為 5 欄
    for (var i=0; i<L.leaveAnchors.length; i++){
      var a = L.leaveAnchors[i];
      if (c >= a && c < a + slotWidth) { inLeave = true; break; }
    }
  }

  if (!inTraining && !inLeave) return;

  // gate + reset checkbox
  try { CacheService.getDocumentCache().put('DIALOG_OPEN', '1', 20); } catch(_) {}
  markSystemEdit_(2);
  try { eff.setValue(false); } catch(_) {}

  // 在手機 app 中，需要延遲一下確保 checkbox 狀態已更新
  // 使用 Utilities.sleep 延遲 100ms，然後再打開對話框
  Utilities.sleep(100);

  // delegate to existing handler (allowUi = true)
  try {
    handleLeaveTrainingOnEdit_({ range: eff, value: 'TRUE', oldValue: e.oldValue }, true);
  } catch (err) {
    clearDialogGate_();
    // 在手機 app 中，如果打開對話框失敗，顯示提示
    safeToast_('請使用菜單打開表單', '提示', 5);
  }
}

function onEditInstalled_(e) {
  try {
    if (!e || !e.range) {
      console.log('onEditInstalled_: e 或 e.range 為空');
      return;
    }
    console.log('onEditInstalled_ 觸發: ' + e.range.getA1Notation() + ', 值: ' + e.value);
    masterOnEdit_(e, true);
  } catch(err) {
    console.error('onEditInstalled_ 執行錯誤: ' + err.message);
    console.error('Stack: ' + err.stack);
    // 不拋出錯誤，避免影響其他功能
  }
}

function masterOnEdit_(e, allowUi) {
  try {
    var sheet = e.range.getSheet();
    var name = sheet.getName();

  var range = e.range;
  var col = range.getColumn();
  var row = range.getRow();
  var a1 = range.getA1Notation();
  
  // --- 任務 A1: 偵測 B3 改月份數字 -> 重建月曆（優先處理，不依賴工作表名稱） ---
  // 檢查是否為 B3 儲存格（第2欄，第3行）
  var isB3MonthSelector = (col === 2 && row === 3) || (a1 === 'B3');
  
  if (isB3MonthSelector) {
    console.log('偵測到 B3 月份選擇器變更，A1: ' + a1 + ', 新值: ' + e.value + ', 舊值: ' + e.oldValue);
    
    // 檢查值是否真的改變了
    var newVal = String(e.value || '').trim();
    var oldVal = String(e.oldValue || '').trim();
    
    if (newVal === oldVal && newVal !== '') {
      console.log('B3 值未改變，跳過更新');
      return;
    }
    
    // 驗證 B3 的值是否有效（1-12）
    var monthNum = parseInt(newVal, 10);
    if (isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
      console.warn('B3 值無效: ' + newVal);
      safeToast_('請在 B3 輸入有效月份 (1-12)', '錯誤', 3);
      return;
    }
    
    // 使用 Utilities.sleep 確保值已寫入
    Utilities.sleep(100);
    
    // 重建月曆（舊版功能）
    try {
      updateRoster(sheet);
    } catch(err) {
      console.error('updateRoster error: ' + err.message);
      console.error('Stack: ' + err.stack);
      safeToast_('重建月曆時發生錯誤: ' + err.message, '錯誤', 5);
    }
    return;
  }

    // 1. 如果不是月份更表，直接忽略（B3 檢查已完成，這裡只處理其他編輯）
    if (getMonthIndex_(name) === -1) {
      console.log('masterOnEdit_: 不是月份更表，跳過: ' + name);
      return;
    }
    
    // 1.5. 自動初始化活動區域（如果尚未初始化）
    // 只在第一次編輯時檢查，避免每次編輯都檢查
    try {
      var cache = CacheService.getDocumentCache();
      var initKey = 'AUTO_INIT_' + name;
      if (!cache.get(initKey)) {
        autoInitializeActivityAreas_(sheet);
        cache.put(initKey, '1', 3600); // 1小時內不再檢查
      }
    } catch(e) {
      // 忽略初始化檢查錯誤，不影響正常流程
    }
    
    console.log('masterOnEdit_ 執行: ' + name + ', 儲存格: ' + e.range.getA1Notation());
  
  // 檢查連續工作5天警告（如果修改的是排班區）
  // 檢查是否在排班日期欄位範圍內（D欄到AH欄）
  var isInDayColumn = (col >= ROSTER.COL_DAY_START && col <= ROSTER.COL_DAY_END);
  // 檢查是否在排班區行範圍內（包括LG和RFWT，包括名稱行和空白行）
  var isInRosterRow = (row >= ROSTER.LG.FIRST_ROW && row <= ROSTER.RFWT.LAST_ROW);
  
  if (isInDayColumn && isInRosterRow) {
    try {
      console.log('檢查連續工作日: row=' + row + ', col=' + col);
      checkConsecutiveWorkingDays_(sheet, row);
    } catch(err) {
      console.error('檢查連續工作天數失敗: ' + err.message);
      console.error('Stack: ' + err.stack);
    }
  }
  
  // B3 是唯一選擇月份的儲存格，已移除 D1:H1 月份選擇器功能
  
  // --- 任務 B: 偵測 Checkbox 或 Summary 點擊 -> 彈出表單 ---
  // 放寬欄位限制到 100
  if (col <= 100) { 
    handleLeaveTrainingOnEdit_(e, allowUi);
  }

  // --- 任務 C: 偵測排班表刪除 -> 標記 Summary 為紅色並彈窗 ---
  try { monitorRosterDeletion_(e); } catch(err) {
    console.error('monitorRosterDeletion_ 錯誤: ' + err.message);
  }
  
  // --- 任務 D: 偵測排班變更 -> 記錄 Email 通知 ---
  try { emailRosterOnChange_(e); } catch(err) {
    console.error('emailRosterOnChange_ 錯誤: ' + err.message);
  }
  } catch(err) {
    console.error('masterOnEdit_ 執行錯誤: ' + err.message);
    console.error('Stack: ' + err.stack);
    // 不拋出錯誤，避免影響其他功能
  }
}

function setupTriggers() {
  safeToast_('正在檢查觸發器狀態...', '系統');
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ui = safeGetUi_();
  var triggers = ScriptApp.getProjectTriggers();
  var hasOnEditInstalled = false;
  var hasDaily17 = false;
  var hasDaily20 = false;
  var hasMonthlyRoster = false;
  
  triggers.forEach(function(t){
    if (t.getHandlerFunction() === 'onEditInstalled_' && t.getEventType() === ScriptApp.EventType.ON_EDIT) {
      hasOnEditInstalled = true;
    }
    if (t.getHandlerFunction() === 'dailyChangeNotificationRunner' && t.getEventType() === ScriptApp.EventType.CLOCK) {
      // 檢查觸發時間（無法直接獲取，所以假設如果存在就認為已設定）
      hasDaily17 = true;
      hasDaily20 = true;
    }
    if (t.getHandlerFunction() === 'checkMonthlyRosterSend' && t.getEventType() === ScriptApp.EventType.CLOCK) {
      hasMonthlyRoster = true;
    }
  });
  
  if (!hasOnEditInstalled) {
    try {
      ScriptApp.newTrigger('onEditInstalled_').forSpreadsheet(ss).onEdit().create();
      console.log('已建立 onEditInstalled_ 觸發器');
    } catch(e) {
      console.error('建立 onEditInstalled_ 觸發器失敗: ' + e.message);
      if (ui) ui.alert('錯誤', '建立觸發器失敗: ' + e.message, ui.ButtonSet.OK);
    }
  } else {
    console.log('onEditInstalled_ 觸發器已存在');
  }
  if (!hasDaily17 || !hasDaily20) {
    // 每天執行：下午5點檢查變更通知，晚上8點檢查課堂提醒
    if (!hasDaily17) {
      ScriptApp.newTrigger('dailyChangeNotificationRunner').timeBased().everyDays(1).atHour(17).create();
    }
    if (!hasDaily20) {
      ScriptApp.newTrigger('dailyChangeNotificationRunner').timeBased().everyDays(1).atHour(20).create();
    }
  }
  if (!hasMonthlyRoster) {
    // 每月28號晚上8點發送下個月更表
    // 使用每天檢查的方式，在28號時觸發
    ScriptApp.newTrigger('checkMonthlyRosterSend')
      .timeBased()
      .everyDays(1)
      .atHour(20)
      .create();
  }
  
  if (ui) ui.alert('完成', '已建立/修復觸發器', ui.ButtonSet.OK);
  else safeToast_('已建立/修復 triggers', '完成', 4);
}

/*************************************************
 * STAFFCONFIG
 * 
 * 重要：所有編碼中包含同事的名稱，統一由 StaffConfig 控制。
 * - 所有同事名稱必須從 StaffConfig 工作表讀取
 * - 不允許從排班表或其他來源讀取同事名稱
 * - 使用 getStaffFromConfig_() 或 buildStaffMaps_() 獲取同事資料
 *************************************************/
function getStaffFromConfig_() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName(STAFF_CONFIG_SHEET);
    if (!sh) throw new Error('找不到 StaffConfig 工作表');
    
    // 使用更安全的方式獲取最後一行，避免合併儲存格問題
    var lastRow;
    try {
      lastRow = sh.getLastRow();
    } catch(e) {
      // 如果 getLastRow() 失敗，嘗試使用 getMaxRows() 作為備選
      console.warn('getLastRow() 失敗，使用 getMaxRows(): ' + e.message);
      lastRow = sh.getMaxRows();
    }
    
    if (lastRow < STAFF_CONFIG.FIRST_ROW) return [];
    
    // 計算需要讀取的行數
    var numRows = lastRow - STAFF_CONFIG.FIRST_ROW + 1;
    if (numRows <= 0) return [];
    
    // 使用更安全的方式讀取資料，避免合併儲存格問題
    var data;
    try {
      data = sh.getRange(
        STAFF_CONFIG.FIRST_ROW, 1,
        numRows,
        STAFF_CONFIG.COL_SHOW  // 讀取到 J 欄（show?）
      ).getValues();
    } catch(e) {
      // 如果讀取範圍失敗，嘗試逐行讀取
      console.warn('批量讀取 StaffConfig 失敗，改用逐行讀取: ' + e.message);
      data = [];
      for (var r = STAFF_CONFIG.FIRST_ROW; r <= lastRow; r++) {
        try {
          var rowData = sh.getRange(r, 1, 1, STAFF_CONFIG.COL_SHOW).getValues()[0];
          data.push(rowData);
        } catch(e2) {
          // 跳過無法讀取的行
          console.warn('無法讀取 StaffConfig 第 ' + r + ' 行: ' + e2.message);
        }
      }
    }
  
  var staff = [];
  for (var i=0; i<data.length; i++){
    var r = data[i];
    var name = String(r[STAFF_CONFIG.COL_STAFF_NAME-1] || '').trim();
    var fig  = normalizeStaffCode_(r[STAFF_CONFIG.COL_STAFF_FIGURE-1]);
    if (!name && !fig) continue;
    
    // 讀取 show? 欄位（J 欄，索引 9）
    // 如果未勾選（false）或為空，則不顯示在排班表
    var showInRoster = r[STAFF_CONFIG.COL_SHOW-1];
    var shouldShow = (showInRoster === true || showInRoster === 'TRUE' || String(showInRoster).toUpperCase() === 'TRUE');
    
    staff.push({
      sort: r[STAFF_CONFIG.COL_SORT-1],
      title: String(r[STAFF_CONFIG.COL_TITLE-1] || '').trim(),
      staffName: name,  // 統一由 StaffConfig 控制
      staffFigure: fig,
      email: String(r[STAFF_CONFIG.COL_EMAIL-1] || '').trim(),
      notification: r[STAFF_CONFIG.COL_NOTIFICATION-1] === true || String(r[STAFF_CONFIG.COL_NOTIFICATION-1]).toUpperCase() === 'TRUE',
      dutyShop: String(r[STAFF_CONFIG.COL_DUTY_SHOP-1] || 'LG').trim().toUpperCase(),
      joinDate: parseDate_(r[STAFF_CONFIG.COL_JOIN_DATE-1]),
      showInRoster: shouldShow  // 是否顯示在排班表
    });
  }
  return staff;
  } catch(e) {
    console.error('getStaffFromConfig_ error: ' + e.message);
    console.error('Stack: ' + e.stack);
    // 返回空陣列而不是拋出錯誤，避免中斷整個流程
    return [];
  }
}

/**
 * 建立同事資料的映射表（按 staffFigure 索引）
 * 所有同事名稱統一由 StaffConfig 控制
 */
function buildStaffMaps_() {
  var list = getStaffFromConfig_();
  var byFigure = {};
  list.forEach(function(s){ if (s.staffFigure) byFigure[s.staffFigure] = s; });
  return { list:list, byFigure:byFigure };
}

/**
 * 根據 staffFigure 獲取同事名稱（統一由 StaffConfig 控制）
 * @param {string} staffFigure - 同事代號
 * @return {string} 同事名稱，如果找不到則返回空字串
 */
function getStaffNameFromConfig_(staffFigure) {
  if (!staffFigure) return '';
  var maps = buildStaffMaps_();
  var fig = normalizeStaffCode_(staffFigure);
  var staff = maps.byFigure[fig];
  return staff ? staff.staffName : '';
}

/*************************************************
 * MONTH INDEX (Must be present!)
 *************************************************/
function getMonthIndex_(sheetName) {
  if (!sheetName) return -1;
  var name = String(sheetName).trim();
  
  // 1. 直接匹配標準月份名稱（如 "JAN 2026", "FEB 2026"）
  var idx = MONTH_NAMES.indexOf(name);
  if (idx !== -1) return idx;
  
  // 2. 標準化空格後匹配（如 "JAN 2026"）
  var norm = name.replace(/\s+/g,' ').trim();
  idx = MONTH_NAMES.indexOf(norm);
  if (idx !== -1) return idx;
  
  // 3. 匹配 "MMM/YYYY" 格式（如 "FEB/2026", "Feb/2026"）- 不檢查年份，只要月份匹配即可
  var mmmYyyyMatch = name.match(/^([A-Za-z]{3,4})\/(\d{4})$/);
  if (mmmYyyyMatch) {
    var mon = mmmYyyyMatch[1].toUpperCase();
    // 移除年份檢查，只要月份匹配即可
    if (mon === 'SEPT') mon = 'SEP';
    var keys = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
    var i2 = keys.indexOf(mon);
    if (i2 !== -1) return i2;
  }
  
  // 4. 匹配 "MMM YYYY" 格式（如 "FEB 2026", "Feb 2026"）- 不檢查年份，只要月份匹配即可
  var m = norm.toUpperCase().match(/^([A-Z]+)\s*(\d{4})$/);
  if (m) {
    var mon = m[1];
    // 移除年份檢查，只要月份匹配即可
    if (mon === 'SEPT') mon = 'SEP';
    var keys = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
    var i2 = keys.indexOf(mon);
    if (i2 !== -1) return i2;
  }
  
  // 5. 匹配純月份名稱（如 "JAN", "FEB", "Jan", "Feb"）- 不帶年份
  var pureMonth = norm.toUpperCase();
  if (pureMonth === 'SEPT') pureMonth = 'SEP';
  var keys = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
  var i3 = keys.indexOf(pureMonth);
  if (i3 !== -1) return i3;
  
  return -1;
}

// ... (後續代碼略，文件太長)
// 完整代碼請參考原始文件

