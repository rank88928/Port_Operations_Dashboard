//資料源試算表路徑
const SHEET_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vROpFTg8B-Nb0fZ4ED2osEjt8HXr0hIw4UJSCBv9PoAccMiuHf_HCk_6gMlBnCxLXioQZwAV2NleR8M/pub?output=csv";

let berthData = [];

const berthGrid = document.getElementById("berthGrid");
const searchInput = document.getElementById("searchInput");
const riskFilter = document.getElementById("riskFilter");
const typeFilter = document.getElementById("typeFilter");
const resetButton = document.getElementById("resetButton");
const resultCount = document.getElementById("resultCount");

const message = document.getElementById("message");

//csv處理  試算表匯出為該格式
function parseCSV(csv) {
  const rows = [];

  let row = [];
  let value = "";
  let insideQuotes = false;

  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    const nextChar = csv[i + 1];

    // 雙引號
    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        value += '"';
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }

      continue;
    }

    // 逗號
    if (char === "," && !insideQuotes) {
      row.push(value);

      value = "";

      continue;
    }

    // 換行
    if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && nextChar === "\n") {
        i++;
      }

      row.push(value);

      rows.push(row);

      row = [];

      value = "";

      continue;
    }

    value += char;
  }

  // 最後一列
  if (value !== "" || row.length > 0) {
    row.push(value);

    rows.push(row);
  }

  if (rows.length === 0) {
    return [];
  }

  // 第一列 = Header
  const headers = rows[0].map((header) => header.trim());

  // 轉成 Object
  return rows
    .slice(1)

    .filter((row) => row.some((value) => value.trim() !== ""))

    .map((row) => {
      const object = {};

      headers.forEach((header, index) => {
        object[header] = row[index]?.trim() ?? "";
      });

      return object;
    });
}

//轉換資料格式
//試算表上為純文本 將其正規化為物件
function normalizeData(rawData) {
  return rawData.map((item) => {
    //比例計算
    const demurrageText = item["滯期貨物狀態 (Demurrage Cargo Condition)"] || "0%";
    const demurrage = parseInt(demurrageText.replace("%", ""), 10) || 0;

    //映射
    const riskText = item["風險等級 (Risk Level)"] || "";
    let risk = "Low";
    if (riskText.includes("High")) {
      risk = "High";
    } else if (riskText.includes("Medium")) {
      risk = "Medium";
    } else if (riskText.includes("Restricted")) {
      risk = "Restricted";
    } else if (riskText.includes("Low")) {
      risk = "Low";
    }

    return {
      berth: item["泊位 (Berth)"] || "-",
      priorityType: item["優先/類型 (Priority / Type)"] || "-",
      demurrage,
      currentETD: item["目前船舶離港時間 (Current Ship ETD)"] || "-",
      upcomingETA: item["下一艘船預計到港 (Upcoming Vessel ETA)"] || "-",
      upcomingETD: item["下一艘船預計離港 (Upcoming Vessel ETD)"] || "-",
      expectedPicking: item["預計完成提貨 (Expected Finished Picking)"] || "-",
      notes: item["堆場/作業備註 (Yard / Operational Notes)"] || "-",
      risk,
      riskText,
      comment: item["中文註釋"] || "-",
    };
  });
}

/* =========================================================
   TYPE
========================================================= */

function getTypeName(type = "") {
  if (type.includes("RO-RO")) {
    return "RO-RO";
  }

  if (type.includes("Bulk")) {
    return "Bulk cargo";
  }

  if (type.includes("Logger")) {
    return "Logger vessel";
  }

  if (type.includes("Deep-draft")) {
    return "Deep-draft";
  }

  if (type.includes("Near sea")) {
    return "Near sea";
  }

  return "Other";
}

/* =========================================================
   PROGRESS COLOR
========================================================= */

function getProgressColor(value) {
  if (value >= 100) {
    return "#c62828";
  }

  if (value >= 60) {
    return "#a96300";
  }

  if (value > 0) {
    return "#d19a38";
  }

  return "#b9c3cb";
}

/* =========================================================
   CARD
========================================================= */

function createCard(item, index) {
  const riskClass = `risk-${item.risk.toLowerCase()}`;

  return `
        <article class="berth-card ${riskClass}" data-index="${index}">
            <!-- Header -->

            <div class="card-header">
                <div>
                    <div class="berth-number">
                        ${item.berth}
                    </div>
                    <div class="card-type">
                        ${item.priorityType}
                    </div>
                </div>

                <span class="risk ${item.risk}">
                    ${item.riskText}
                </span>
            </div>


            <!-- Demurrage -->

            <div class="demurrage-section">
                <div class="demurrage-title">
                    <span>
                        滯期貨物狀態
                    </span>
                    <span class="demurrage-value">
                        ${item.demurrage}%
                    </span>
                </div>


                <div class="progress">
                    <div
                        class="progress-bar"
                        style="
                            width:${Math.min(item.demurrage, 100)}%;
                            background:${getProgressColor(item.demurrage)}">
                        </div>
                </div>
            </div>


            <!-- Main Data -->

            <div class="card-data">
                <div class="data-item">
                    <div class="data-label">
                        目前船舶 ETD
                    </div>
                    <div class="data-value">
                        ${item.currentETD}
                    </div>
                </div>


                <div class="data-item">
                    <div class="data-label">
                        下一艘船 ETA
                    </div>
                    <div class="data-value">
                        ${item.upcomingETA}
                    </div>
                </div>


                <div class="data-item">
                    <div class="data-label">
                        下一艘船 ETD
                    </div>
                    <div class="data-value">
                        ${item.upcomingETD}
                    </div>
                </div>


                <div class="data-item">
                    <div class="data-label">
                        預計完成提貨
                    </div>
                    <div class="data-value">
                        ${item.expectedPicking}
                    </div>
                </div>
            </div>


            <!-- Notes -->

            <div class="card-notes">
                <div class="notes-label">
                    堆場 / 作業備註
                </div>
                <div class="notes-content">
                    ${item.notes}
                </div>
            </div>


            <!-- Footer -->

            <div class="card-footer">
                <div class="comment-preview">
                    ${item.comment}
                </div>
                <div class="detail-button">
                    詳細 →
                </div>
            </div>

        </article>
    `;
}

/* =========================================================
   RENDER
========================================================= */

function renderBerths(data) {
  resultCount.textContent = `${data.length} 個泊位`;

  if (data.length === 0) {
    berthGrid.innerHTML = `
            <div class="empty">
                沒有符合條件的泊位資料
            </div>
        `;

    return;
  }

  berthGrid.innerHTML = data
    .map((item) => {
      // 使用 berth 找回原始資料 index
      const index = berthData.indexOf(item);

      return createCard(item, index);
    })
    .join("");
}

/* =========================================================
   FILTER
========================================================= */

function filterData() {
  const keyword = searchInput.value.trim().toLowerCase();

  const risk = riskFilter.value;

  const type = typeFilter.value;

  const result = berthData.filter((item) => {
    const searchText = [item.berth, item.priorityType, item.currentETD, item.upcomingETA, item.upcomingETD, item.expectedPicking, item.notes, item.comment].join(" ").toLowerCase();

    const matchSearch = !keyword || searchText.includes(keyword);

    const matchRisk = risk === "all" || item.risk === risk;

    const matchType = type === "all" || getTypeName(item.priorityType) === type;

    return matchSearch && matchRisk && matchType;
  });

  renderBerths(result);
}

/* =========================================================
   TYPE FILTER
========================================================= */

function buildTypeFilter() {
  // 清除舊選項
  typeFilter.innerHTML = `
        <option value="all">
            所有類型
        </option>
    `;

  const types = [...new Set(berthData.map((item) => getTypeName(item.priorityType)))];

  types.forEach((type) => {
    const option = document.createElement("option");

    option.value = type;

    option.textContent = type;

    typeFilter.appendChild(option);
  });
}

/* =========================================================
   SUMMARY
========================================================= */

function updateSummary() {
  const total = berthData.length;

  const high = berthData.filter((item) => item.risk === "High").length;

  const restricted = berthData.filter((item) => item.risk === "Restricted").length;

  const demurrage = berthData.filter((item) => item.demurrage >= 60).length;

  document.getElementById("totalBerths").textContent = total;

  document.getElementById("highRisk").textContent = high;

  document.getElementById("restrictedBerths").textContent = restricted;

  document.getElementById("demurrageRisk").textContent = demurrage;
}

/* =========================================================
   MODAL
========================================================= */

function openDetail(index) {
  const item = berthData[index];

  if (!item) {
    return;
  }

  const modal = document.getElementById("detailModal");

  const detail = document.getElementById("modalBody");

  detail.innerHTML = `

        <div class="modal-title">

            <div>

                <h2>
                    ${item.berth}
                </h2>

                <div class="modal-type">
                    ${item.priorityType}
                </div>

            </div>


            <span class="risk ${item.risk}">
                ${item.riskText}
            </span>

        </div>


        <div class="modal-grid">

            <div class="modal-item">

                <div class="modal-label">
                    滯期貨物狀態
                </div>

                <div class="modal-value">
                    ${item.demurrage}%
                </div>

            </div>


            <div class="modal-item">

                <div class="modal-label">
                    目前船舶離港時間
                </div>

                <div class="modal-value">
                    ${item.currentETD}
                </div>

            </div>


            <div class="modal-item">

                <div class="modal-label">
                    下一艘船預計到港
                </div>

                <div class="modal-value">
                    ${item.upcomingETA}
                </div>

            </div>


            <div class="modal-item">

                <div class="modal-label">
                    下一艘船預計離港
                </div>

                <div class="modal-value">
                    ${item.upcomingETD}
                </div>

            </div>


            <div class="modal-item">

                <div class="modal-label">
                    預計完成提貨
                </div>

                <div class="modal-value">
                    ${item.expectedPicking}
                </div>

            </div>


            <div class="modal-item">

                <div class="modal-label">
                    風險等級
                </div>

                <div class="modal-value">
                    ${item.riskText}
                </div>

            </div>


            <div class="modal-item modal-full">

                <div class="modal-label">
                    堆場 / 作業備註
                </div>

                <div class="modal-value">
                    ${item.notes}
                </div>

            </div>

        </div>


        <div class="modal-comment">

            <div class="modal-comment-title">
                中文註釋
            </div>

            <div class="modal-comment-text">
                ${item.comment}
            </div>

        </div>

    `;

  modal.classList.remove("hidden");
}

/* =========================================================
   CLOSE MODAL
========================================================= */

function closeModal() {
  document.getElementById("detailModal").classList.add("hidden");
}

/* =========================================================
   LOAD GOOGLE SHEET
========================================================= */

async function loadData() {
  try {
    const response = await fetch(SHEET_URL);

    const csv = await response.text();

    /* -----------------------------------------
           CSV
        ----------------------------------------- */

    const rawData = parseCSV(csv);

    console.log("Google Sheet 原始資料:", rawData);

    /* -----------------------------------------
           Normalize
        ----------------------------------------- */

    berthData = normalizeData(rawData);

    console.log("轉換後資料:", berthData);

    /* -----------------------------------------
           更新 UI
        ----------------------------------------- */

    updateSummary();

    buildTypeFilter();

    renderBerths(berthData);

    const now = new Date();
  } catch (error) {
    console.error("資料載入失敗:", error);

    status.textContent = "資料載入失敗";

    message.innerHTML = `
            <div class="error">

                無法取得 Google Sheet 資料。

                <br><br>

                ${error.message}

            </div>
        `;
  }
}

/* =========================================================
   EVENTS
========================================================= */

// 搜尋
searchInput.addEventListener("input", filterData);

// Risk
riskFilter.addEventListener("change", filterData);

// Type
typeFilter.addEventListener("change", filterData);

// Reset
resetButton.addEventListener("click", () => {
  searchInput.value = "";

  riskFilter.value = "all";

  typeFilter.value = "all";

  renderBerths(berthData);
});

// Card click
berthGrid.addEventListener("click", (event) => {
  const card = event.target.closest(".berth-card");

  if (!card) {
    return;
  }

  const index = Number(card.dataset.index);

  openDetail(index);
});

// Modal close
document.getElementById("modalClose").addEventListener("click", closeModal);

// Modal overlay
document.getElementById("modalOverlay").addEventListener("click", closeModal);

// ESC
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeModal();
  }
});

/* =========================================================
   CLOCK
========================================================= */

function updateClock() {
  const now = new Date();

  const text = now.toLocaleString("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  document.getElementById("currentTime").textContent = text;
}

/* =========================================================
   INITIALIZE
========================================================= */

updateClock();

setInterval(updateClock, 1000);

// 從 Google Sheet 載入資料
loadData();
