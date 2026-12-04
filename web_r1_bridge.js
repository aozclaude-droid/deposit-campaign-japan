"use strict";
function filterSupersededBaseRateRowsV20261119(rows) {
  const superseded = new Set(rows.flatMap(row => [row.supersedes_record_id, ...(Array.isArray(row.supersedes_record_ids) ? row.supersedes_record_ids : [])]).filter(Boolean).map(String));
  return rows.filter(row => !superseded.has(String(row.base_rate_record_id)));
}


(() => {
  const R1 = {
    dataRoot: "./r1_data",
    mapUrl: "./r1_assets/japan-prefectures.svg",
    data: {},
    selectedTerm: 12,
    view: "base",
    loaded: false,
    error: "",
    mapSvgText: "",
    mapLoadError: "",
    analyticsMatrixMode: "base",
    analyticsChartTerm: 12
  };

  const $ = (sel, root=document) => root.querySelector(sel);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);

  const num = (v) => {
    const s = String(v ?? "").replace(/[,%％\s]/g, "");
    const x = Number(s);
    return Number.isFinite(x) ? x : null;
  };

  const pick = (row, ...keys) => {
    for (const k of keys) {
      if (row && row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== "") return row[k];
    }
    return "";
  };

  const termMonths = (row) => {
    const direct = num(pick(row, "term_months", "term_month", "months"));
    if (direct !== null) return Math.round(direct);
    const label = String(pick(row, "term_label", "term", "預入期間・年限")).trim();
    let m = label.match(/(\d+)\s*(?:か月|ヶ月|ヵ月|カ月|月)/);
    if (m) return Number(m[1]);
    m = label.match(/(\d+)\s*年/);
    return m ? Number(m[1]) * 12 : null;
  };

  const rateValue = (row) => num(pick(
    row, "rate_percent", "effective_rate_percent", "resolved_effective_rate_percent",
    "effective_rate", "interest_rate_numeric", "interest_rate"
  ));

  const inst = (row) => String(pick(row, "institution_name", "金融機関名")).trim();
  const INSTITUTION_TYPE_ORDER = window.DEPOSIT_INSTITUTION_TYPE_ORDER || ["都市銀行","地方銀行","ネット銀行","その他銀行","信用金庫","信用組合","JA等","労働金庫"];
  function canonicalInstitutionType(value, institutionName = "") {
    if (typeof window.canonicalDepositInstitutionType === "function") {
      return window.canonicalDepositInstitutionType(value, institutionName);
    }
    let type = String(value || "").trim();
    const name = String(institutionName || "").trim();
    if (["新たな形態の銀行","ネット銀行等","インターネット銀行"].includes(type)) type = "ネット銀行";
    else if (["地銀","第二地銀","第二地方銀行"].includes(type)) type = "地方銀行";
    else if (["信託銀行","その他の銀行"].includes(type)) type = "その他銀行";
    else if (["JA","農業協同組合","信用農業協同組合連合会"].includes(type)) type = "JA等";
    if (name === "ゆうちょ銀行" || type === "ゆうちょ銀行") type = "都市銀行";
    return type;
  }
  const instType = (row) => canonicalInstitutionType(pick(row, "institution_type_normalized", "institution_type", "金融機関種別", "institution_type_raw"), inst(row));
  const orderedInstitutionTypes = (values) => [...new Set(values.filter(Boolean))].sort((a,b) => {
    const ai = INSTITUTION_TYPE_ORDER.indexOf(a), bi = INSTITUTION_TYPE_ORDER.indexOf(b);
    if (ai !== bi) return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
    return a.localeCompare(b,"ja");
  });
  const pref = (row) => String(pick(row, "prefecture", "都道府県")).trim();
  const region = (row) => String(pick(row, "region", "地域")).trim();
  const sourceDate = (row) => String(pick(row, "source_as_of_date", "effective_from", "base_rate_source_date", "observation_date", "observed_at")).trim();

  const fmtRate = (v) => v === null || !Number.isFinite(v) ? "—" : `${v.toFixed(3).replace(/0+$/,"").replace(/\.$/,"")}%`;
  const fmt = (v) => Number(v || 0).toLocaleString("ja-JP");

  function isNetBank(row) {
    const t = instType(row);
    const p = pref(row);
    const r = region(row);
    return /ネット銀行|インターネット銀行/.test(t) || /全国/.test(p) || /全国/.test(r);
  }

  async function loadJson(name) {
    if (name === "base_rate_history.json") return ensureBaseRateView();
    if (name === "current_default_ranking.json") return window.DepositData.current();
    return window.DepositData.json(`${R1.dataRoot}/${name}`);
  }

  function ensureShell() {
    if ($("#r1BridgeShell")) return;
    const shell = document.createElement("section");
    shell.id = "r1BridgeShell";
    shell.className = "r1-shell";
    shell.innerHTML = `
      <div class="r1-head">
        <div>
          <div class="r1-kicker">BASE RATE / EFFECTIVE RATE</div>
          <h2>通常金利・実効金利（R1）</h2>
          <p>R1完成版の通常金利DBと実効金利計算結果を表示します。既存のキャンペーン検索DBとは分離して読み込んでいます。</p>
        </div>
        <div id="r1ReleaseBadge" class="r1-release-badge">読込中</div>
      </div>
      <div id="r1Error" class="r1-error" hidden></div>
      <div id="r1Stats" class="r1-stats"></div>
      <div class="r1-toolbar">
        <div class="r1-switch" role="tablist" aria-label="R1表示">
          <button type="button" class="r1-switch-btn is-active" data-r1-view="base">通常金利ランキング</button>
          <button type="button" class="r1-switch-btn" data-r1-view="heat">都道府県平均</button>
          <button type="button" class="r1-switch-btn" data-r1-view="effective">キャンペーン実効金利</button>
        </div>
        <label>年限
          <select id="r1Term">
            <option value="6">6か月</option>
            <option value="12" selected>1年</option>
            <option value="36">3年</option>
            <option value="60">5年</option>
          </select>
        </label>
        <label>都道府県
          <select id="r1Pref"><option value="">全国</option></select>
        </label>
        <label>金融機関種別
          <select id="r1Type"><option value="">すべて</option></select>
        </label>
        <label class="r1-search">金融機関
          <input id="r1Search" type="search" placeholder="金融機関名で検索">
        </label>
      </div>
      <div id="r1Content"></div>
      <p class="r1-footnote">※ 通常金利ランキングはR1の current_default_ranking を使用。都道府県平均は金融機関ごとに1セルへ正規化したうえで平均し、ネット銀行は都道府県集計から除外して全国向け別枠で表示します。</p>
    `;

    const anchor =
      $(".workspace-tabs-shell")?.parentElement ||
      $("#rate-analytics")?.parentElement ||
      $("main") ||
      $("#app") ||
      document.body;
    anchor.appendChild(shell);

    shell.addEventListener("click", (e) => {
      const b = e.target.closest("[data-r1-view]");
      if (!b) return;
      R1.view = b.dataset.r1View;
      if (R1.view === "heat" && ![12,36,60].includes(R1.selectedTerm)) {
        R1.selectedTerm = 12;
        if ($("#r1Term")) $("#r1Term").value = "12";
      }
      shell.querySelectorAll("[data-r1-view]").forEach(x => x.classList.toggle("is-active", x === b));
      render();
    });
    $("#r1Term").addEventListener("change", (e) => { R1.selectedTerm = Number(e.target.value); render(); });
    $("#r1Pref").addEventListener("change", render);
    $("#r1Type").addEventListener("change", render);
    $("#r1Search").addEventListener("input", render);
  }

  function populateFilters() {
    const rows = R1.data.current || [];
    const prefs = [...new Set(rows.map(pref).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"ja"));
    const types = orderedInstitutionTypes(rows.map(instType));
    $("#r1Pref").innerHTML = `<option value="">全国</option>${prefs.map(x=>`<option>${esc(x)}</option>`).join("")}`;
    $("#r1Type").innerHTML = `<option value="">すべて</option>${types.map(x=>`<option>${esc(x)}</option>`).join("")}`;
  }

  function filteredBaseRows({ignorePref=false}={}) {
    const p = $("#r1Pref")?.value || "";
    const t = $("#r1Type")?.value || "";
    const q = ($("#r1Search")?.value || "").trim().toLowerCase();
    return (R1.data.current || []).filter(r => {
      if (termMonths(r) !== R1.selectedTerm) return false;
      if (!ignorePref && p && pref(r) !== p) return false;
      if (t && instType(r) !== t) return false;
      if (q && !inst(r).toLowerCase().includes(q)) return false;
      return rateValue(r) !== null;
    });
  }

  function representativeByInstitution(rows) {
    const map = new Map();
    for (const r of rows) {
      const name = inst(r);
      if (!name) continue;
      if (!map.has(name)) map.set(name, []);
      map.get(name).push(r);
    }
    return [...map.entries()].map(([name, rs]) => {
      const rates = rs.map(rateValue).filter(v => v !== null);
      return {
        institution_name: name,
        institution_type: instType(rs[0]),
        prefecture: pref(rs[0]),
        region: region(rs[0]),
        rate: rates.length ? rates.reduce((a,b)=>a+b,0)/rates.length : null,
        source_date: rs.length ? baseRateDateLabel(rs.slice().sort((a,b)=>sourceDate(b).localeCompare(sourceDate(a)))[0]) : "",
        source_count: rs.length
      };
    }).filter(x => x.rate !== null);
  }

  function renderStats() {
    const st = R1.data.status || {};
    $("#r1ReleaseBadge").textContent = st.release_version ? `R1 ${st.release_version}` : "R1 RELEASE";
    const cards = [
      ["通常金利履歴", st.base_rate_history_record_count ?? (R1.data.history || []).length],
      ["金融機関", st.base_rate_institution_count ?? "128"],
      ["解決済みキャンペーン", st.resolved_campaign_count ?? (R1.data.resolved || []).length],
      ["history-linked", st.history_linked_campaign_count ?? (R1.data.historyLinked || []).length]
    ];
    $("#r1Stats").innerHTML = cards.map(([k,v]) => `<div class="r1-stat"><span>${esc(k)}</span><strong>${esc(fmt(v))}</strong></div>`).join("");
  }

  function renderBase() {
    const reps = representativeByInstitution(filteredBaseRows()).sort((a,b)=>b.rate-a.rate || a.institution_name.localeCompare(b.institution_name,"ja"));
    const max = 100;
    const shown = reps.slice(0,max);
    const rows = shown.map((r,i)=>`
      <tr>
        <td class="r1-rank">${i+1}</td>
        <td><strong>${institutionProfileLink(r.institution_name)}</strong><small>${esc(r.institution_type)} / ${esc(r.prefecture || "全国")}</small></td>
        <td class="r1-rate">${fmtRate(r.rate)}</td>
        <td>${esc(r.source_date || "—")}</td>
      </tr>`).join("");
    $("#r1Content").innerHTML = `
      <div class="r1-summaryline">${fmt(reps.length)}金融機関 / ${R1.selectedTerm/12 >= 1 ? (R1.selectedTerm/12)+"年" : R1.selectedTerm+"か月"} / 上位${Math.min(max,reps.length)}件</div>
      <div class="r1-table-wrap"><table class="r1-table"><thead><tr><th>順位</th><th>金融機関</th><th>通常金利</th><th>基準日</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="4" class="r1-empty">条件に一致する通常金利がありません。</td></tr>`}</tbody></table></div>`;
  }

  function heatColor(v,min,max) {
    if (!Number.isFinite(v)) return {bg:"#f1f4f8",fg:"#57657a"};
    const t = max > min ? Math.max(0,Math.min(1,(v-min)/(max-min))) : .5;
    const lo=[224,242,255], hi=[210,48,48];
    const rgb=lo.map((x,i)=>Math.round(x+(hi[i]-x)*t));
    const lum=(0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2])/255;
    return {bg:`rgb(${rgb.join(",")})`,fg:lum<.55?"#fff":"#10223c"};
  }

  const PREF_CODE_TO_NAME = {
    "01":"北海道","02":"青森県","03":"岩手県","04":"宮城県","05":"秋田県","06":"山形県","07":"福島県",
    "08":"茨城県","09":"栃木県","10":"群馬県","11":"埼玉県","12":"千葉県","13":"東京都","14":"神奈川県",
    "15":"新潟県","16":"富山県","17":"石川県","18":"福井県","19":"山梨県","20":"長野県","21":"岐阜県",
    "22":"静岡県","23":"愛知県","24":"三重県","25":"滋賀県","26":"京都府","27":"大阪府","28":"兵庫県",
    "29":"奈良県","30":"和歌山県","31":"鳥取県","32":"島根県","33":"岡山県","34":"広島県","35":"山口県",
    "36":"徳島県","37":"香川県","38":"愛媛県","39":"高知県","40":"福岡県","41":"佐賀県","42":"長崎県",
    "43":"熊本県","44":"大分県","45":"宮崎県","46":"鹿児島県","47":"沖縄県"
  };

  const shortPref = (p) => p === "北海道" ? "北海道" : p.replace(/[都府県]$/,"");

  function mapTermLabel(months) {
    return months === 12 ? "1年" : months === 36 ? "3年" : months === 60 ? "5年" : `${months}か月`;
  }

  async function ensureMapSvg() {
    if (R1.mapSvgText) return R1.mapSvgText;
    try {
      const res = await fetch(R1.mapUrl, { cache: "force-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const svg = await res.text();
      if (!/geolonia-svg-map/.test(svg) || !/data-code=["']47["']/.test(svg)) {
        throw new Error("SVG structure validation failed");
      }
      R1.mapSvgText = svg;
      return svg;
    } catch (err) {
      R1.mapLoadError = String(err?.message || err);
      throw err;
    }
  }

  function heatDataset() {
    const base = representativeByInstitution(filteredBaseRows({ignorePref:true}));
    const local = base.filter(r => !isNetBank(r) && r.prefecture);
    const byPref = new Map();
    for (const r of local) {
      if (!byPref.has(r.prefecture)) byPref.set(r.prefecture, []);
      byPref.get(r.prefecture).push(r.rate);
    }
    const rows = [];
    for (const [p, arr] of byPref.entries()) {
      rows.push({
        prefecture: p,
        institutionCount: arr.length,
        averageRate: arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : null
      });
    }
    const values = rows.map(x=>x.averageRate).filter(Number.isFinite);
    return {
      byPref,
      rows,
      min: values.length ? Math.min(...values) : 0,
      max: values.length ? Math.max(...values) : 0,
      nationwide: base.filter(isNetBank).sort((a,b)=>b.rate-a.rate)
    };
  }

  function setPrefShapesColor(group, bg) {
    const shapes = group.querySelectorAll("path, polygon, rect, circle, ellipse");
    if (shapes.length) {
      shapes.forEach(el => {
        el.style.fill = bg;
        el.style.stroke = "#ffffff";
        el.style.strokeWidth = "0.7";
        el.style.vectorEffect = "non-scaling-stroke";
      });
    } else {
      group.style.fill = bg;
      group.style.stroke = "#ffffff";
    }
  }

  function addPrefLabel(svg, group, code, rate, fg) {
    try {
      const box = group.getBBox();
      if (!box || !Number.isFinite(box.x) || box.width <= 0 || box.height <= 0) return;
      const p = PREF_CODE_TO_NAME[code];
      if (!p) return;
      const label = document.createElementNS("http://www.w3.org/2000/svg","text");
      label.setAttribute("x", String(box.x + box.width/2));
      label.setAttribute("y", String(box.y + box.height/2));
      label.setAttribute("text-anchor","middle");
      label.setAttribute("dominant-baseline","middle");
      label.setAttribute("class","r1-map-label");
      label.setAttribute("fill", fg);
      label.setAttribute("pointer-events","none");
      label.textContent = `${shortPref(p)} ${Number.isFinite(rate) ? fmtRate(rate) : "—"}`;
      svg.appendChild(label);
    } catch (_) {}
  }

  function attachMapTooltip(host, svg, stats) {
    let tip = host.querySelector(".r1-map-tooltip");
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "r1-map-tooltip";
      host.appendChild(tip);
    }
    const update = (e, p, avg, count) => {
      tip.innerHTML = `<strong>${esc(p)}</strong><span>${mapTermLabel(R1.selectedTerm)} 平均 ${avg===null?"—":fmtRate(avg)}</span><small>${count}金融機関</small>`;
      const rect = host.getBoundingClientRect();
      const x = Math.max(8, Math.min(rect.width - 170, e.clientX - rect.left + 12));
      const y = Math.max(8, Math.min(rect.height - 78, e.clientY - rect.top + 12));
      tip.style.transform = `translate(${x}px,${y}px)`;
      tip.classList.add("is-visible");
    };
    svg.querySelectorAll(".prefecture[data-code]").forEach(g => {
      const code = String(g.getAttribute("data-code") || "").padStart(2,"0");
      const p = PREF_CODE_TO_NAME[code];
      if (!p) return;
      const arr = stats.byPref.get(p) || [];
      const avg = arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : null;
      g.setAttribute("role","button");
      g.setAttribute("tabindex","0");
      g.setAttribute("aria-label", `${p} ${mapTermLabel(R1.selectedTerm)}平均 ${avg===null?"データなし":fmtRate(avg)}`);
      g.addEventListener("mousemove", e => update(e,p,avg,arr.length));
      g.addEventListener("mouseenter", e => update(e,p,avg,arr.length));
      g.addEventListener("mouseleave", () => tip.classList.remove("is-visible"));
      g.addEventListener("focus", e => {
        const r = g.getBoundingClientRect();
        update({clientX:r.left+r.width/2,clientY:r.top+r.height/2},p,avg,arr.length);
      });
      g.addEventListener("blur", () => tip.classList.remove("is-visible"));
      g.addEventListener("click", () => {
        const prefSel = $("#r1Pref");
        if (prefSel && [...prefSel.options].some(o => o.value === p || o.textContent === p)) prefSel.value = p;
        R1.view = "base";
        document.querySelectorAll("[data-r1-view]").forEach(x => x.classList.toggle("is-active", x.dataset.r1View === "base"));
        render();
      });
    });
  }

  function renderOkinawaInset(host, svg, stats) {
    const okinawa = svg.querySelector('.prefecture[data-code="47"]');
    if (!okinawa) return;
    try {
      const box = okinawa.getBBox();
      const clone = okinawa.cloneNode(true);
      const inset = document.createElement("div");
      inset.className = "r1-okinawa-inset";
      const title = document.createElement("div");
      title.className = "r1-okinawa-title";
      const arr = stats.byPref.get("沖縄県") || [];
      const avg = arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : null;
      title.textContent = `沖縄 ${avg===null?"—":fmtRate(avg)} / ${arr.length}先`;
      inset.appendChild(title);
      const mini = document.createElementNS("http://www.w3.org/2000/svg","svg");
      const padX = Math.max(1, box.width * .12);
      const padY = Math.max(1, box.height * .12);
      mini.setAttribute("viewBox", `${box.x-padX} ${box.y-padY} ${box.width+2*padX} ${box.height+2*padY}`);
      mini.setAttribute("aria-label","沖縄県拡大");
      mini.appendChild(clone);
      inset.appendChild(mini);
      host.appendChild(inset);
    } catch (_) {}
  }

  async function paintJapanMap(stats) {
    const host = $("#r1JapanMap");
    if (!host) return;
    try {
      const svgText = await ensureMapSvg();
      host.innerHTML = svgText;
      const svg = host.querySelector("svg");
      if (!svg) throw new Error("SVG root missing");
      svg.classList.add("r1-japan-svg");
      svg.setAttribute("role","img");
      svg.setAttribute("aria-label", `${mapTermLabel(R1.selectedTerm)} 通常金利 都道府県平均ヒートマップ`);

      const labels = [];
      svg.querySelectorAll(".prefecture[data-code]").forEach(g => {
        const code = String(g.getAttribute("data-code") || "").padStart(2,"0");
        const p = PREF_CODE_TO_NAME[code];
        if (!p) return;
        const arr = stats.byPref.get(p) || [];
        const avg = arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : null;
        const c = avg === null ? {bg:"#eef2f6",fg:"#64748b"} : heatColor(avg,stats.min,stats.max);
        setPrefShapesColor(g,c.bg);
        labels.push({g,code,avg,fg:c.fg});
      });
      labels.forEach(x => addPrefLabel(svg,x.g,x.code,x.avg,x.fg));
      attachMapTooltip(host,svg,stats);
      renderOkinawaInset(host,svg,stats);
    } catch (err) {
      host.innerHTML = `<div class="r1-map-error">日本地図SVGを読み込めませんでした。${esc(String(err?.message||err))}</div>`;
    }
  }

  function renderHeat() {
    if (![12,36,60].includes(R1.selectedTerm)) {
      R1.selectedTerm = 12;
      if ($("#r1Term")) $("#r1Term").value = "12";
    }
    const stats = heatDataset();
    const chips = [12,36,60].map(m => `<button type="button" class="r1-map-term ${m===R1.selectedTerm?"is-active":""}" data-r1-map-term="${m}">${mapTermLabel(m)}</button>`).join("");
    const net = stats.nationwide;
    $("#r1Content").innerHTML = `
      <div class="r1-map-toolbar">
        <div>
          <strong>通常金利 都道府県平均</strong>
          <span>金融機関ごとに1セルへ正規化した平均</span>
        </div>
        <div class="r1-map-term-switch">${chips}</div>
      </div>
      <div class="r1-map-layout">
        <div>
          <div class="r1-map-legend">
            <span>低</span><i class="r1-map-gradient"></i><span>高</span>
            <b>${fmtRate(stats.min)}</b><span>～</span><b>${fmtRate(stats.max)}</b>
          </div>
          <div id="r1JapanMap" class="r1-japan-map"><div class="r1-map-loading">日本地図を描画中…</div></div>
        </div>
        <aside class="r1-map-side">
          <div class="r1-map-side-card">
            <h3>全国向け（ネット銀行等）</h3>
            <p>都道府県平均には含めません。</p>
            <div class="r1-netbank-list">
              ${net.length ? net.map((r,i)=>`<div><span>${i+1}. ${institutionProfileLink(r.institution_name)}</span><strong>${fmtRate(r.rate)}</strong></div>`).join("") : `<p>該当データなし</p>`}
            </div>
          </div>
          <div class="r1-map-side-card">
            <h3>集計状況</h3>
            <dl>
              <div><dt>年限</dt><dd>${mapTermLabel(R1.selectedTerm)}</dd></div>
              <div><dt>都道府県データ</dt><dd>${stats.rows.length} / 47</dd></div>
              <div><dt>最低平均</dt><dd>${fmtRate(stats.min)}</dd></div>
              <div><dt>最高平均</dt><dd>${fmtRate(stats.max)}</dd></div>
            </dl>
          </div>
        </aside>
      </div>
      <div class="r1-map-attribution">地図SVG: Geolonia japanese-prefectures（Wikipedia「日本地図.svg」を基礎、GFDL）。Web表示時はローカル保存SVGを使用します。</div>`;

    document.querySelectorAll("[data-r1-map-term]").forEach(b => {
      b.addEventListener("click", () => {
        R1.selectedTerm = Number(b.dataset.r1MapTerm);
        if ($("#r1Term")) $("#r1Term").value = String(R1.selectedTerm);
        renderHeat();
      });
    });
    paintJapanMap(stats);
  }

  function effectiveRate(row) {
    return num(pick(row,
      "effective_rate_percent","resolved_effective_rate_percent","effective_rate",
      "calculated_effective_rate_percent","interest_rate_numeric"
    ));
  }

  function renderEffective() {
    const p = $("#r1Pref")?.value || "";
    const q = ($("#r1Search")?.value || "").trim().toLowerCase();
    const t = $("#r1Type")?.value || "";
    const rows=(R1.data.resolved||[]).filter(r=>{
      const tm=termMonths(r);
      if (tm !== null && tm !== R1.selectedTerm) return false;
      if (p && pref(r) && pref(r)!==p) return false;
      if (t && instType(r) && instType(r)!==t) return false;
      if (q && !inst(r).toLowerCase().includes(q)) return false;
      return effectiveRate(r)!==null;
    }).sort((a,b)=>effectiveRate(b)-effectiveRate(a)).slice(0,100);

    const html=rows.map((r,i)=>{
      const campaign=pick(r,"campaign_name","キャンペーン名");
      const rateType=pick(r,"rate_type","campaign_rate_type");
      const base=num(pick(r,"base_rate_percent","matched_base_rate_percent","base_rate"));
      const spread=num(pick(r,"spread_percent","uplift_percent","rate_spread_percent"));
      return `<tr>
        <td class="r1-rank">${i+1}</td>
        <td><strong>${esc(inst(r))}</strong><small>${esc(campaign)}</small></td>
        <td>${esc(pick(r,"term_label","term","預入期間・年限") || "—")}</td>
        <td>${esc(rateType || "—")}</td>
        <td>${fmtRate(base)}</td>
        <td>${fmtRate(spread)}</td>
        <td class="r1-rate">${fmtRate(effectiveRate(r))}</td>
      </tr>`;
    }).join("");
    $("#r1Content").innerHTML=`
      <div class="r1-summaryline">解決済みキャンペーンの実効金利を表示。UNRESOLVED / 相当利回りは含めません。</div>
      <div class="r1-table-wrap"><table class="r1-table"><thead><tr><th>順位</th><th>金融機関 / キャンペーン</th><th>年限</th><th>型</th><th>基準金利</th><th>上乗せ</th><th>実効金利</th></tr></thead>
      <tbody>${html || `<tr><td colspan="7" class="r1-empty">条件に一致する実効金利がありません。</td></tr>`}</tbody></table></div>`;
  }

  function render() {
    if (!R1.loaded) return;
    renderStats();
    if (R1.view === "heat") renderHeat();
    else if (R1.view === "effective") renderEffective();
    else renderBase();
  }

  const R1_MATRIX_TERMS = [
    {months:6,label:"6か月"},
    {months:12,label:"1年"},
    {months:36,label:"3年"},
    {months:60,label:"5年"}
  ];
  const PREFECTURES_NORTH_TO_SOUTH = [
    "北海道","青森県","岩手県","宮城県","秋田県","山形県","福島県","茨城県","栃木県","群馬県","埼玉県","千葉県",
    "東京都","神奈川県","新潟県","富山県","石川県","福井県","山梨県","長野県","岐阜県","静岡県","愛知県","三重県",
    "滋賀県","京都府","大阪府","兵庫県","奈良県","和歌山県","鳥取県","島根県","岡山県","広島県","山口県","徳島県",
    "香川県","愛媛県","高知県","福岡県","佐賀県","長崎県","熊本県","大分県","宮崎県","鹿児島県","沖縄県"
  ];

  function amountMinValue(row) {
    const candidates = [
      pick(row,"amount_min","amount_min_yen","minimum_amount","deposit_amount_min")
    ];
    for (const v of candidates) {
      const x = num(v);
      if (x !== null) return x;
    }
    return null;
  }

  function rateTypeValue(row) {
    return String(pick(row,"rate_type","campaign_rate_type","effective_rate_type")).trim();
  }

  function productTypeValue(row) {
    return String(pick(row,"product_type","商品区分")).trim();
  }

  function representativeBaseCell(rows) {
    const valid = rows.map(r => ({row:r,rate:rateValue(r),amountMin:amountMinValue(r)}))
      .filter(x => x.rate !== null);
    if (!valid.length) return {rate:null,status:"NO_RATE",rows:0};
    const distinct = [...new Set(valid.map(x => x.rate.toFixed(9)))];
    if (distinct.length === 1) {
      return {rate:valid[0].rate,status:"CONSENSUS",rows:valid.length};
    }
    const withAmount = valid.filter(x => x.amountMin !== null)
      .sort((a,b)=>a.amountMin-b.amountMin || a.rate-b.rate);
    if (withAmount.length) {
      const minAmt = withAmount[0].amountMin;
      const smallest = withAmount.filter(x => x.amountMin === minAmt);
      const rates = [...new Set(smallest.map(x => x.rate.toFixed(9)))];
      if (rates.length === 1) {
        return {rate:smallest[0].rate,status:"SMALL_STANDARD_BAND",rows:valid.length,amountMin:minAmt};
      }
    }
    return {rate:null,status:"AMBIGUOUS_AMOUNT_BANDS",rows:valid.length};
  }

  function effectiveCell(rows) {
    const valid = rows.filter(r => {
      const rt = rateTypeValue(r);
      if (/EQUIVALENT_RETURN/i.test(rt)) return false;
      return effectiveRate(r) !== null;
    });
    if (!valid.length) return {rate:null,status:"NO_RATE",rows:0};
    const best = valid.slice().sort((a,b)=>effectiveRate(b)-effectiveRate(a))[0];
    return {
      rate:effectiveRate(best),
      status:"MAX_EFFECTIVE",
      rows:valid.length,
      campaign:pick(best,"campaign_name","キャンペーン名"),
      rateType:rateTypeValue(best)
    };
  }


  const ORDINARY_MATRIX_PRODUCTS = new Set(["普通預金", "普通貯金"]);
  const ORDINARY_MATRIX_REGIONS = new Map([
    ["北海道","北海道・東北"],["青森県","北海道・東北"],["岩手県","北海道・東北"],["宮城県","北海道・東北"],["秋田県","北海道・東北"],["山形県","北海道・東北"],["福島県","北海道・東北"],
    ["茨城県","関東"],["栃木県","関東"],["群馬県","関東"],["埼玉県","関東"],["千葉県","関東"],["神奈川県","関東"],["東京都","東京"],
    ["新潟県","甲信越・北陸"],["富山県","甲信越・北陸"],["石川県","甲信越・北陸"],["福井県","甲信越・北陸"],["山梨県","甲信越・北陸"],["長野県","甲信越・北陸"],
    ["岐阜県","東海"],["静岡県","東海"],["愛知県","東海"],["三重県","東海"],
    ["滋賀県","近畿"],["京都府","近畿"],["兵庫県","近畿"],["奈良県","近畿"],["和歌山県","近畿"],["大阪府","大阪"],
    ["鳥取県","中国"],["島根県","中国"],["岡山県","中国"],["広島県","中国"],["山口県","中国"],
    ["徳島県","四国"],["香川県","四国"],["愛媛県","四国"],["高知県","四国"],
    ["福岡県","九州・沖縄"],["佐賀県","九州・沖縄"],["長崎県","九州・沖縄"],["熊本県","九州・沖縄"],["大分県","九州・沖縄"],["宮崎県","九州・沖縄"],["鹿児島県","九州・沖縄"],["沖縄県","九州・沖縄"]
  ]);

  function ordinaryMatrixRegion(row) {
    return region(row) || ORDINARY_MATRIX_REGIONS.get(pref(row)) || "";
  }

  function ordinaryMatrixDate(value) {
    const s = String(value || "").trim().slice(0,10);
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
  }

  function ordinaryMatrixToday() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  }

  function isOrdinaryHistoryRow(row) {
    const family = String(pick(row,"product_family","product_category")).trim().toUpperCase();
    const label = String(pick(row,"product_label","product_type","商品区分","product_name")).trim();
    return family === "ORDINARY_DEPOSIT" || /普通預金|普通貯金/.test(label);
  }

  function currentOrdinaryHistoryRows() {
    return window.DepositRateComparison.select(R1.data.history || [], {family:"ordinary",basis:$("#analyticsRateBasis")?.value || "maximum"});
  }

  function ordinarySmallBalanceScore(row) {
    const band = String(pick(row,"amount_band","product_label","rate_condition")).replace(/[,，\s]/g,"");
    if (/100万円以下|100万円まで|百万円以下|百万円まで/.test(band)) return 0;
    if (/以下|まで|未満/.test(band)) return 1;
    if (/GENERAL_OR_UNSPECIFIED|一般|指定なし/.test(band)) return 2;
    return 3;
  }

  function representativeOrdinaryRow(rows) {
    return rows.slice().sort((a,b) => ordinarySmallBalanceScore(a)-ordinarySmallBalanceScore(b)
      || rateValue(b)-rateValue(a)
      || String(sourceDate(b)).localeCompare(String(sourceDate(a))))[0] || null;
  }

  function buildR1OrdinaryMatrix() {
    const f = matrixFilters();
    const groups = new Map();
    currentOrdinaryHistoryRows().forEach(row => {
      if (f.prefecture && pref(row) !== f.prefecture) return;
      if (f.prefectures.size && !f.prefectures.has(pref(row))) return;
      if (f.institutionType && instType(row) !== f.institutionType) return;
      if (f.regions.size && !f.regions.has(ordinaryMatrixRegion(row))) return;
      const name = inst(row);
      if (!groups.has(name)) groups.set(name,[]);
      groups.get(name).push(row);
    });

    let entries = [...groups.entries()].map(([institution,rows]) => {
      const selected = representativeOrdinaryRow(rows);
      return {
        institution,
        rate: selected ? rateValue(selected) : null,
        institutionType: selected ? instType(selected) : instType(rows[0]),
        prefecture: selected ? pref(selected) : pref(rows[0]),
        sourceDate: selected ? baseRateDateLabel(selected) : "",
        amountBand: selected ? window.DepositRateComparison.conditionLabel(selected) : "",
        sourceCount: rows.length
      };
    }).filter(item => item.rate !== null)
      .sort((a,b)=>b.rate-a.rate || a.institution.localeCompare(b.institution,"ja"));

    const allCount = entries.length;
    let previousRate = null;
    let previousRank = 0;
    entries = entries.map((item,index) => {
      const rank = previousRate !== null && Math.abs(item.rate-previousRate)<1e-12 ? previousRank : index+1;
      previousRate = item.rate;
      previousRank = rank;
      return {...item,rank};
    });
    const allRates = [...groups.values()].map(rows => {
      const selected = representativeOrdinaryRow(rows);
      return selected ? rateValue(selected) : null;
    }).filter(v => v !== null);
    const maximum = allRates.length ? Math.max(...allRates) : null;
    const maximumInstitutions = maximum === null ? [] : [...groups.entries()].filter(([,rows]) => {
      const selected = representativeOrdinaryRow(rows);
      const representativeRate = selected ? rateValue(selected) : null;
      return representativeRate !== null && Math.abs(representativeRate-maximum)<1e-12;
    }).map(([name])=>name);
    return {
      filters:f,
      entries,
      allCount,
      average:allRates.length ? allRates.reduce((a,b)=>a+b,0)/allRates.length : null,
      maximum,
      maximumInstitutions,
      sourceRowCount:currentOrdinaryHistoryRows().length
    };
  }

  function niceHistogramStep(range, targetBars=14) {
    if (!Number.isFinite(range) || range <= 0) return 0.01;
    const rough = range / targetBars;
    const magnitude = 10 ** Math.floor(Math.log10(rough));
    const normalized = rough / magnitude;
    const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
    return nice * magnitude;
  }

  function buildRateHistogram(points) {
    const samples = (points || []).map((entry,index) => {
      if (typeof entry === "number") return {rate:entry,institution:`金融機関${index+1}`,institutionType:"",prefecture:""};
      return {...entry,rate:Number(entry?.rate)};
    }).filter(item => Number.isFinite(item.rate)).sort((a,b)=>a.rate-b.rate || String(a.institution||"").localeCompare(String(b.institution||""),"ja"));
    if (!samples.length) return {bins:[],maximumCount:0,step:0};
    const minimum = samples[0].rate;
    const maximum = samples.at(-1).rate;
    const step = niceHistogramStep(maximum-minimum);
    const start = Math.floor(minimum/step)*step;
    const rawCount = maximum === minimum ? 1 : Math.ceil((maximum-start)/step)+1;
    const binCount = Math.max(1,Math.min(24,rawCount));
    const actualStep = binCount === rawCount ? step : niceHistogramStep((maximum-start)/20,1);
    const bins = Array.from({length:Math.max(1,Math.ceil((maximum-start)/actualStep)+1)},(_,index)=>({
      from:start+index*actualStep,
      to:start+(index+1)*actualStep,
      count:0,
      members:[]
    })).slice(0,24);
    samples.forEach(sample => {
      let index = Math.floor((sample.rate-start)/actualStep+1e-10);
      index = Math.max(0,Math.min(bins.length-1,index));
      bins[index].members.push(sample);
      bins[index].count = bins[index].members.length;
    });
    return {bins,maximumCount:Math.max(...bins.map(bin=>bin.count),0),step:actualStep};
  }

  function histogramRateLabel(value) {
    return Number(value).toFixed(3).replace(/0+$/," ").trim().replace(/\.$/,"");
  }

  function rateHistogramHtml(points, label, controls="") {
    const model = buildRateHistogram(points);
    if (!model.bins.length) return `<section class="r1-rate-histogram"><div class="r1-rate-histogram-head"><div><h4>金利分布</h4><p>X軸：金利（年率％）／Y軸：金融機関数</p></div>${controls}</div><div class="r1-empty">グラフ化できる金利データがありません。</div></section>`;
    const width=960, height=360, left=64, right=22, top=24, bottom=78;
    const chartWidth=width-left-right, chartHeight=height-top-bottom;
    const slot=chartWidth/model.bins.length;
    const barWidth=Math.max(3,slot*.72);
    const yTop=Math.max(1,model.maximumCount);
    const grid = Array.from({length:5},(_,index)=>{
      const ratio=index/4;
      const y=top+chartHeight*(1-ratio);
      const value=Math.round(yTop*ratio);
      return `<line x1="${left}" y1="${y}" x2="${width-right}" y2="${y}"/><text x="${left-10}" y="${y+4}" text-anchor="end">${fmt(value)}</text>`;
    }).join("");
    const bars=model.bins.map((bin,index)=>{
      const x=left+index*slot+(slot-barWidth)/2;
      const barHeight=bin.count/yTop*chartHeight;
      const y=top+chartHeight-barHeight;
      const rangeLabel=`${histogramRateLabel(bin.from)}%以上・${histogramRateLabel(bin.to)}%未満`;
      const members=encodeURIComponent(JSON.stringify(bin.members.map(item=>({
        institution:String(item.institution||""),rate:item.rate,
        institutionType:String(item.institutionType||""),prefecture:String(item.prefecture||"")
      }))));
      const interactive=bin.count ? ` tabindex="0" role="button" aria-label="${esc(rangeLabel)}の${fmt(bin.count)}金融機関を表示" data-r1-histogram-bin="1" data-r1-histogram-range="${esc(rangeLabel)}" data-r1-histogram-members="${members}"` : "";
      return `<g class="r1-histogram-bar${bin.count ? " is-clickable" : ""}"${interactive}><title>${esc(rangeLabel)}：${fmt(bin.count)}金融機関（クリックで一覧表示）</title><rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="3"/><text class="r1-histogram-count" x="${x+barWidth/2}" y="${Math.max(top+10,y-5)}" text-anchor="middle">${bin.count ? fmt(bin.count) : ""}</text><text class="r1-histogram-xlabel" x="${x+barWidth/2}" y="${height-bottom+18}" transform="rotate(-42 ${x+barWidth/2} ${height-bottom+18})" text-anchor="end">${esc(histogramRateLabel(bin.from))}</text></g>`;
    }).join("");
    return `<section class="r1-rate-histogram">
      <div class="r1-rate-histogram-head"><div><h4>${esc(label)}の金利分布</h4><p>X軸：金利（年率％）／Y軸：金融機関数　階級幅：${esc(histogramRateLabel(model.step))}%　対象：${fmt(points.length)}金融機関　棒をクリックすると内訳を表示</p></div>${controls}</div>
      <div class="r1-rate-histogram-scroll"><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(label)}の金利帯別金融機関数"><g class="r1-histogram-grid">${grid}</g><line class="r1-histogram-axis" x1="${left}" y1="${top}" x2="${left}" y2="${height-bottom}"/><line class="r1-histogram-axis" x1="${left}" y1="${height-bottom}" x2="${width-right}" y2="${height-bottom}"/>${bars}<text class="r1-histogram-axis-label" x="${(left+width-right)/2}" y="${height-8}" text-anchor="middle">金利（年率％、${esc(histogramRateLabel(model.step))}%刻み）</text><text class="r1-histogram-axis-label" x="15" y="${top+chartHeight/2}" transform="rotate(-90 15 ${top+chartHeight/2})" text-anchor="middle">金融機関数</text></svg></div>
      <div class="r1-histogram-details" data-r1-histogram-details hidden><div class="r1-histogram-details-head"><div><h5 data-r1-histogram-title></h5><p data-r1-histogram-summary></p></div><button type="button" data-r1-histogram-close>閉じる</button></div><ul data-r1-histogram-list></ul></div>
    </section>`;
  }

  function wireHistogramInteractions(host) {
    host.querySelectorAll("[data-r1-histogram-bin]").forEach(bar => {
      const open = () => {
        const section=bar.closest(".r1-rate-histogram");
        const panel=section?.querySelector("[data-r1-histogram-details]");
        if (!panel) return;
        let members=[];
        try { members=JSON.parse(decodeURIComponent(bar.dataset.r1HistogramMembers || "%5B%5D")); } catch (_) { members=[]; }
        members.sort((a,b)=>Number(b.rate)-Number(a.rate) || String(a.institution).localeCompare(String(b.institution),"ja"));
        section.querySelectorAll(".r1-histogram-bar.is-selected").forEach(node=>node.classList.remove("is-selected"));
        bar.classList.add("is-selected");
        panel.querySelector("[data-r1-histogram-title]").textContent=`${bar.dataset.r1HistogramRange}の金融機関`;
        panel.querySelector("[data-r1-histogram-summary]").textContent=`${fmt(members.length)}金融機関（同一階級内は金利の高い順）`;
        panel.querySelector("[data-r1-histogram-list]").innerHTML=members.map(item=>`<li><strong>${institutionProfileLink(item.institution || "名称不明")}</strong><span>${fmtRate(Number(item.rate))}</span><small>${esc([item.institutionType,item.prefecture].filter(Boolean).join(" / "))}</small></li>`).join("");
        panel.hidden=false;
        panel.scrollIntoView({block:"nearest",behavior:"smooth"});
      };
      bar.addEventListener("click",open);
      bar.addEventListener("keydown",event=>{ if(event.key==="Enter" || event.key===" "){event.preventDefault();open();} });
    });
    host.querySelectorAll("[data-r1-histogram-close]").forEach(button=>button.addEventListener("click",()=>{
      const section=button.closest(".r1-rate-histogram");
      const panel=section?.querySelector("[data-r1-histogram-details]");
      if(panel) panel.hidden=true;
      section?.querySelectorAll(".r1-histogram-bar.is-selected").forEach(node=>node.classList.remove("is-selected"));
    }));
  }

  function r1OrdinaryMatrixHtml(model) {
    const names = model.maximumInstitutions.length > 2
      ? `${model.maximumInstitutions.slice(0,2).join("・")}ほか${fmt(model.maximumInstitutions.length-2)}先`
      : model.maximumInstitutions.join("・");
    const rows = model.entries.length ? model.entries.map((item,index)=>`<tr>
      <th scope="row"><strong>${institutionProfileLink(item.institution)}</strong><small>${esc(item.institutionType)}${item.prefecture ? ` / ${esc(item.prefecture)}` : ""}</small></th>
      <td class="r1-matrix-cell"><strong>${fmtRate(item.rate)}</strong><small>${esc(item.sourceDate || "基準日不明")}${item.amountBand ? ` / ${esc(item.amountBand)}を採用` : ""}</small><span class="rank-badge">${item.rank}位</span></td>
    </tr>`).join("") : `<tr><td colspan="2" class="r1-empty">条件に一致する普通預金データがありません。</td></tr>`;
    return `<section class="r1-ordinary-matrix">
      <div class="r1-analytics-matrix-summary"><span>全${fmt(model.allCount)}金融機関・全順位</span><span>${$("#analyticsRateBasis")?.value === "standard" ? "標準金利" : "達成可能な最高金利"}・商品条件ごとの最新値（読込 ${fmt(model.sourceRowCount)}行・同一金利は同順位）</span></div>
      <div class="r1-matrix-stat-grid"><article class="r1-matrix-stat"><h4>普通預金</h4><div><span>最高</span><strong>${fmtRate(model.maximum)}</strong><small>${esc(names || "—")}</small></div><div><span>平均</span><strong>${fmtRate(model.average)}</strong><small>${fmt(model.allCount)}金融機関</small></div></article></div>
      <p class="r1-matrix-scroll-hint">普通預金には預入期間がないため、専用の1列で比較します。商品・条件ごとに現在の掲載値を選びます。最高金利には年金・年齢・ネット取引等の条件を併記します。改定日不明の明細は、確認できた取得日を表示します。</p>
      <div class="r1-matrix-scroll"><table class="r1-analytics-matrix"><thead><tr><th>金融機関</th><th>普通預金</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${rateHistogramHtml(model.entries.map(item=>({rate:item.rate,institution:item.institution,institutionType:item.institutionType,prefecture:item.prefecture})),"普通預金")}
    </section>`;
  }

  function matrixFilters() {
    const ownPref = $("#r1MatrixPref")?.value || "";
    const ownType = $("#r1MatrixType")?.value || "";
    const existingRegions = $("#analyticsRegionFilter")
      ? Array.from($("#analyticsRegionFilter").selectedOptions).map(o=>o.value).filter(Boolean)
      : [];
    const existingProducts = $("#analyticsProductFilter")
      ? Array.from($("#analyticsProductFilter").selectedOptions).map(o=>o.value).filter(Boolean)
      : [];
    const existingPrefectures = $("#analyticsPrefectureFilter")
      ? Array.from($("#analyticsPrefectureFilter").selectedOptions).map(o=>o.value).filter(Boolean)
      : [];
    const displayMode = "all";
    return {prefecture:ownPref,institutionType:ownType,regions:new Set(existingRegions),prefectures:new Set(existingPrefectures),products:new Set(existingProducts),displayMode};
  }

  function buildR1Matrix(mode) {
    const f = matrixFilters();
    const basis = $("#analyticsRateBasis")?.value || "maximum";
    const historyConditional = (R1.data.history || []).filter(row => /^CURRENT_(STANDARD|CONDITIONAL)$/.test(row.comparison_category || ""));
    const source = mode === "effective" ? (R1.data.resolved || []) : R1_MATRIX_TERMS.flatMap(t => window.DepositRateComparison.select([...(R1.data.current || []),...historyConditional],{family:"term",termMonths:t.months,basis,standardRows:R1.data.current || []}).map(row => ({...row,term_months:t.months})));
    const cellRows = new Map();
    const institutionMeta = new Map();
    let excludedEquivalent = 0;
    let ambiguousBase = 0;

    source.forEach(r => {
      const name = inst(r);
      if (!name) return;
      if (f.prefecture && pref(r) !== f.prefecture) return;
      if (f.prefectures.size && !f.prefectures.has(pref(r))) return;
      if (f.institutionType && instType(r) !== f.institutionType) return;
      if (f.regions.size && region(r) && !f.regions.has(region(r))) return;
      if (mode === "effective" && f.products.size) {
        const pt = productTypeValue(r);
        if (pt && !f.products.has(pt)) return;
      }
      if (mode === "effective" && /EQUIVALENT_RETURN/i.test(rateTypeValue(r))) {
        excludedEquivalent++;
        return;
      }
      const tm = termMonths(r);
      if (!R1_MATRIX_TERMS.some(t => t.months === tm)) return;
      const key = `${name}|||${tm}`;
      if (!cellRows.has(key)) cellRows.set(key, []);
      cellRows.get(key).push(r);
      if (!institutionMeta.has(name)) {
        institutionMeta.set(name,{name,prefecture:pref(r),region:region(r),institutionType:instType(r)});
      }
    });

    const cells = new Map();
    const termStats = new Map(R1_MATRIX_TERMS.map(t => [t.months,[]]));
    institutionMeta.forEach((meta,name) => {
      R1_MATRIX_TERMS.forEach(t => {
        const rows = cellRows.get(`${name}|||${t.months}`) || [];
        const cell = mode === "effective" ? effectiveCell(rows) : representativeBaseCell(rows);
        if (mode === "base" && rows.length) cell.dateLabel = baseRateDateLabel(rows.slice().sort((a,b)=>sourceDate(b).localeCompare(sourceDate(a)))[0]);
        if (mode === "base" && rows.length) cell.conditions = rows[0].selected_condition_label;
        if (mode === "base" && cell.status === "AMBIGUOUS_AMOUNT_BANDS") ambiguousBase++;
        cells.set(`${name}|||${t.months}`,cell);
        if (cell.rate !== null) termStats.get(t.months).push({institution:name,rate:cell.rate,cell});
      });
    });

    const stats = {};
    R1_MATRIX_TERMS.forEach(t => {
      const arr = termStats.get(t.months);
      const rates = arr.map(x=>x.rate);
      const max = rates.length ? Math.max(...rates) : null;
      const topNames = max === null ? [] : arr.filter(x=>Math.abs(x.rate-max)<1e-12).map(x=>x.institution);
      const ranked = arr.slice().sort((a,b)=>b.rate-a.rate || a.institution.localeCompare(b.institution,"ja"));
      let previousRate = null;
      let previousRank = 0;
      ranked.forEach((item,index) => {
        const rank = previousRate !== null && Math.abs(item.rate-previousRate)<1e-12 ? previousRank : index+1;
        item.cell.rank = rank;
        previousRate = item.rate;
        previousRank = rank;
      });
      stats[t.months] = {
        count:arr.length,
        average:rates.length ? rates.reduce((a,b)=>a+b,0)/rates.length : null,
        maximum:max,
        maximumInstitutions:topNames
      };
    });

    let institutions = [...institutionMeta.keys()];
    const rowScore = name => Math.max(...R1_MATRIX_TERMS.map(t => cells.get(`${name}|||${t.months}`)?.rate ?? -Infinity));
    institutions.sort((a,b)=>rowScore(b)-rowScore(a) || a.localeCompare(b,"ja"));

    // 全金融機関を表示するため、上位件数による切り捨ては行わない。

    return {mode,filters:f,institutions,institutionMeta,cells,stats,excludedEquivalent,ambiguousBase};
  }

  function r1MatrixCellHtml(model,name,term) {
    const c = model.cells.get(`${name}|||${term.months}`) || {rate:null,status:"NO_RATE"};
    if (c.rate === null) {
      const note = c.status === "AMBIGUOUS_AMOUNT_BANDS" ? "金額帯要確認" : "—";
      return `<td class="r1-matrix-cell is-empty"><span>${esc(note)}</span></td>`;
    }
    const detail = model.mode === "effective"
      ? `${c.rows}件${c.campaign ? ` / ${c.campaign}` : ""}`
      : `${$("#analyticsRateBasis")?.value === "standard" ? "標準金利" : "達成可能な最高金利"}${c.rows>1 ? ` / ${c.rows}行` : ""}`;
    return `<td class="r1-matrix-cell"><strong>${fmtRate(c.rate)}</strong><small title="${esc(detail)}">${esc(detail)}</small>${c.dateLabel ? `<small>${esc(c.dateLabel)}</small>` : ""}${c.conditions ? `<small class="comparison-conditions">${esc(c.conditions)}</small>` : ""}${c.rank ? `<span class="rank-badge">${c.rank}位</span>` : ""}</td>`;
  }

  function r1MatrixHtml(model) {
    const averageCards = R1_MATRIX_TERMS.map(t => {
      const s = model.stats[t.months];
      const names = s.maximumInstitutions.length > 2 ? `${s.maximumInstitutions.slice(0,2).join("・")}ほか` : s.maximumInstitutions.join("・");
      return `<article class="r1-matrix-stat">
        <h4>${esc(t.label)}</h4>
        <div><span>最高</span><strong>${fmtRate(s.maximum)}</strong><small>${esc(names || "—")}</small></div>
        <div><span>平均</span><strong>${fmtRate(s.average)}</strong><small>${fmt(s.count)}金融機関</small></div>
      </article>`;
    }).join("");

    const body = model.institutions.length ? model.institutions.map(name => {
      const meta = model.institutionMeta.get(name);
      return `<tr>
        <th scope="row"><strong>${institutionProfileLink(name)}</strong><small>${esc(meta?.institutionType || "")}${meta?.prefecture ? ` / ${esc(meta.prefecture)}` : ""}</small></th>
        ${R1_MATRIX_TERMS.map(t => r1MatrixCellHtml(model,name,t)).join("")}
      </tr>`;
    }).join("") : `<tr><td colspan="5" class="r1-empty">条件に一致するR1比較データがありません。</td></tr>`;

    const baseNote = model.mode === "base"
      ? `${$("#analyticsRateBasis")?.value === "standard" ? "標準金利" : "達成可能な最高金利"}を同一金融機関・同一年限で比較。条件付き金利は条件を併記。改定日不明は取得日で表示。`
      : `実効金利は解決済みデータのみ。各金融機関・年限の最高実効金利を表示。相当利回り除外 ${fmt(model.excludedEquivalent)}件。`;

    const chartTerm = R1_MATRIX_TERMS.find(term=>term.months===R1.analyticsChartTerm) || R1_MATRIX_TERMS[1];
    const chartPoints = model.institutions.map(name=>{ const cell=model.cells.get(`${name}|||${chartTerm.months}`); const meta=model.institutionMeta.get(name); return {rate:cell?.rate,institution:name,institutionType:meta?.institutionType||"",prefecture:meta?.prefecture||""}; }).filter(item=>Number.isFinite(item.rate));
    const chartControls = `<div class="r1-histogram-term-switch" aria-label="グラフの預入期間">${R1_MATRIX_TERMS.map(term=>`<button type="button" class="r1-histogram-term ${term.months===chartTerm.months ? "is-active" : ""}" data-r1-chart-term="${term.months}">${esc(term.label)}</button>`).join("")}</div>`;
    return `<div class="r1-analytics-matrix-summary">
      <span>全${fmt(model.institutions.length)}金融機関・全順位</span>
      <span>${esc(baseNote)}</span>
    </div>
    <div class="r1-matrix-stat-grid">${averageCards}</div>
    <p class="r1-matrix-scroll-hint">横にスクロールして6か月・1年・3年・5年を比較できます。金融機関名は左端に固定されます。</p>
    <div class="r1-matrix-scroll"><table class="r1-analytics-matrix">
      <thead><tr><th>金融機関</th>${R1_MATRIX_TERMS.map(t=>`<th>${esc(t.label)}</th>`).join("")}</tr></thead>
      <tbody>${body}</tbody>
    </table></div>
    ${rateHistogramHtml(chartPoints,chartTerm.label,chartControls)}`;
  }

  function populateR1MatrixFilters(shell) {
    const source = [...(R1.data.current||[]),...(R1.data.resolved||[]),...(R1.data.history||[])];
    const availablePrefs = new Set(source.map(pref).filter(Boolean));
    const prefs = PREFECTURES_NORTH_TO_SOUTH.filter(p=>availablePrefs.has(p));
    const types = orderedInstitutionTypes(source.map(instType));
    const prefSel = shell.querySelector("#r1MatrixPref");
    const typeSel = shell.querySelector("#r1MatrixType");
    if (prefSel && prefSel.options.length <= 1) {
      prefSel.innerHTML = `<option value="">全国（全都道府県）</option>${prefs.map(p=>`<option value="${esc(p)}">${esc(p)}</option>`).join("")}`;
    }
    if (typeSel && typeSel.options.length <= 1) {
      typeSel.innerHTML = `<option value="">すべての金融機関</option>${types.map(t=>`<option value="${esc(t)}">${esc(t)}</option>`).join("")}`;
    }
  }

  function renderR1AnalyticsMatrix() {
    const host = $("#r1AnalyticsMatrixBody");
    if (!host || !R1.loaded || state.activeView !== "analytics") return;
    const filters = matrixFilters();
    const ordinaryRequested = filters.products.size === 0 || [...filters.products].some(value => ORDINARY_MATRIX_PRODUCTS.has(value));
    const ordinaryOnly = filters.products.size > 0 && [...filters.products].every(value => ORDINARY_MATRIX_PRODUCTS.has(value));
    const sections = [];
    let ordinaryModel = null;
    if (!ordinaryOnly) sections.push(r1MatrixHtml(buildR1Matrix(R1.analyticsMatrixMode)));
    if (ordinaryRequested) {
      ordinaryModel = buildR1OrdinaryMatrix();
      sections.push(r1OrdinaryMatrixHtml(ordinaryModel));
    }
    host.innerHTML = sections.join("") || '<div class="r1-empty">条件に一致する比較データがありません。</div>';
    if (ordinaryOnly && ordinaryModel) {
      const summary = $("#analyticsSummary");
      if (summary) summary.textContent = `普通預金 / ${$("#analyticsRateBasis")?.value === "standard" ? "標準金利" : "達成可能な最高金利"} / ${fmt(ordinaryModel.allCount)}金融機関`;
      const legacySummary = $("#analyticsResults")?.querySelector(".analytics-data-summary");
      if (legacySummary) legacySummary.innerHTML = `<strong>${fmt(ordinaryModel.allCount)}金融機関</strong><span>最高 ${fmtRate(ordinaryModel.maximum)}</span><span>平均 ${fmtRate(ordinaryModel.average)}</span><span>最新スナップショット ${fmt(ordinaryModel.sourceRowCount)}行</span>`;
    }
    document.querySelectorAll("[data-r1-matrix-mode]").forEach(b => {
      b.classList.toggle("is-active", b.dataset.r1MatrixMode === R1.analyticsMatrixMode);
    });
    wireHistogramInteractions(host);
+    host.querySelectorAll("[data-r1-chart-term]").forEach(button => {
      button.addEventListener("click", () => {
        R1.analyticsChartTerm = Number(button.dataset.r1ChartTerm);
        renderR1AnalyticsMatrix();
      });
    });
  }

  function ensureR1AnalyticsMatrixShell() {
    const analyticsResults = $("#analyticsResults");
    if (!analyticsResults || !R1.loaded) return;
    let shell = $("#r1AnalyticsMatrixShell");
    if (!shell) {
      shell = document.createElement("section");
      shell.id = "r1AnalyticsMatrixShell";
      shell.className = "r1-analytics-matrix-shell";
      shell.innerHTML = `
        <div class="r1-analytics-matrix-head">
          <div>
            <div class="r1-kicker">R1 MATRIX</div>
            <h3>R1 金利比較マトリクス</h3>
            <p>定期預金は6か月・1年・3年・5年、普通預金は預入期間のない専用列で、通常金利履歴の最新値を比較します。</p>
          </div>
          <div class="r1-matrix-mode-switch">
            <button type="button" class="r1-matrix-mode is-active" data-r1-matrix-mode="base">通常金利</button>
            <button type="button" class="r1-matrix-mode" data-r1-matrix-mode="effective">実効金利</button>
          </div>
        </div>
        <div class="r1-matrix-filterbar">
          <label>都道府県<select id="r1MatrixPref"><option value="">全国（全都道府県）</option></select></label>
          <label>金融機関種別<select id="r1MatrixType"><option value="">すべての金融機関</option></select></label>
          <span class="r1-matrix-inherit-note">地域・商品・表示件数は上の既存分析条件を参照します。</span>
        </div>
        <div id="r1AnalyticsMatrixBody"></div>`;
      analyticsResults.insertAdjacentElement("afterend",shell);
      shell.addEventListener("click", e => {
        const b=e.target.closest("[data-r1-matrix-mode]");
        if (!b) return;
        R1.analyticsMatrixMode=b.dataset.r1MatrixMode;
        renderR1AnalyticsMatrix();
      });
      shell.addEventListener("change", e => {
        if (e.target.matches("#r1MatrixPref,#r1MatrixType")) renderR1AnalyticsMatrix();
      });
      populateR1MatrixFilters(shell);
    }
    renderR1AnalyticsMatrix();
  }

  function bindExistingAnalyticsR1Sync() {
    const targets = ["#analyticsRegionFilter","#analyticsPrefectureFilter","#analyticsProductFilter","#analyticsDisplayMode","#analyticsDateFrom","#analyticsDateTo","#analyticsRateBasis"];
    targets.forEach(sel => {
      const el=$(sel);
      if (el && !el.dataset.r1MatrixBound) {
        el.dataset.r1MatrixBound="1";
        el.addEventListener("change", () => window.setTimeout(renderR1AnalyticsMatrix,0));
      }
    });
    const analyticsResults=$("#analyticsResults");
    if (analyticsResults && !analyticsResults.dataset.r1ObserverBound) {
      analyticsResults.dataset.r1ObserverBound="1";
      const obs=new MutationObserver(()=>window.setTimeout(ensureR1AnalyticsMatrixShell,0));
      obs.observe(analyticsResults,{childList:true,subtree:false});
    }
  }

  function initR1AnalyticsMatrixIntegration() {
    ensureR1AnalyticsMatrixShell();
    bindExistingAnalyticsR1Sync();
  }

  let loading;
  async function init() {
    if (state.activeView !== "analytics") return;
    if (R1.loaded) { initR1AnalyticsMatrixIntegration(); return; }
    if (loading) return loading;
    loading = loadAnalytics();
    try { await loading; } finally { loading = null; }
  }
  async function loadAnalytics() {
    ensureShell();
    try {
      const [status, current, history, resolved, historyLinked] = await Promise.all([
        loadJson("release_status.json"),
        loadJson("current_default_ranking.json"),
        loadJson("base_rate_history.json"),
        loadJson("campaign_effective_rate_resolved.json"),
        loadJson("campaign_effective_rate_history_linked.json")
      ]);
      R1.data = {status,current,history:filterSupersededBaseRateRowsV20261119(history),resolved,historyLinked};
      R1.loaded = true;
      window.DepositCurrentRates = Object.freeze({rows:current, loaded:true});
      document.dispatchEvent(new Event('deposit-current-rates-ready'));
      populateFilters();
      if (state.activeView === "analytics") initR1AnalyticsMatrixIntegration();
    } catch (err) {
      R1.error = String(err?.message || err);
      window.DepositCurrentRates = Object.freeze({rows:[], loaded:false, error:R1.error});
      document.dispatchEvent(new Event('deposit-current-rates-ready'));
      const box=$("#r1Error");
      box.hidden=false;
      box.textContent=`R1データを読み込めませんでした: ${R1.error}`;
      $("#r1ReleaseBadge").textContent="読込エラー";
    }
  }

  document.addEventListener("deposit-view-change", init);
  document.addEventListener("DOMContentLoaded", init);
})();
