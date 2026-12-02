"use strict";
function baseRateSnapshotDate(row) {
  return String(row?.effective_from || row?.source_as_of_date || row?.observation_date || row?.observed_at || row?.retrieved_at || "").slice(0,10);
}
function baseRateDateLabel(row) {
  const date = baseRateSnapshotDate(row);
  return row?.record_date_kind === "OBSERVATION" ? (row.date_display || `${date}取得（改定日不明）`) : row?.record_date_kind === "PUBLISHED_REFERENCE_DATE" ? `${date}公表基準日` : row?.record_date_kind === "REVISION_DATE" ? `${date}改定日` : date;
}
function baseRateCurrentSnapshotEligible(row) {
  if (row?.reference_only) return false;
  if (baseRateSnapshotDate(row) > new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Tokyo"}).format(new Date())) return false;
  return row?.record_date_kind !== "OBSERVATION" || String(row.current_ranking_eligible) === "1";
}

function filterSupersededBaseRateRowsV20261119(rows) {
  const superseded = new Set(rows.flatMap(row => [row.supersedes_record_id, ...(Array.isArray(row.supersedes_record_ids) ? row.supersedes_record_ids : [])]).filter(Boolean).map(String));
  return rows.filter(row => !superseded.has(String(row.base_rate_record_id)));
}


const APP_VERSION = "2026.12.02.1";
const PREFECTURE_ORDER = [
  "北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県",
  "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県",
  "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県",
  "岐阜県", "静岡県", "愛知県", "三重県",
  "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県",
  "鳥取県", "島根県", "岡山県", "広島県", "山口県",
  "徳島県", "香川県", "愛媛県", "高知県",
  "福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県"
];
const PREFECTURE_RANK = new Map(PREFECTURE_ORDER.map((name, index) => [name, index]));
const REGION_ORDER = [
  "北海道・東北", "関東", "東京", "甲信越・北陸", "東海",
  "近畿", "大阪", "中国", "四国", "九州・沖縄"
];
const REGION_RANK = new Map(REGION_ORDER.map((name, index) => [name, index]));
const PREFECTURE_REGION = new Map([
  ["北海道", "北海道・東北"], ["青森県", "北海道・東北"], ["岩手県", "北海道・東北"], ["宮城県", "北海道・東北"], ["秋田県", "北海道・東北"], ["山形県", "北海道・東北"], ["福島県", "北海道・東北"],
  ["茨城県", "関東"], ["栃木県", "関東"], ["群馬県", "関東"], ["埼玉県", "関東"], ["千葉県", "関東"], ["神奈川県", "関東"], ["東京都", "東京"],
  ["新潟県", "甲信越・北陸"], ["富山県", "甲信越・北陸"], ["石川県", "甲信越・北陸"], ["福井県", "甲信越・北陸"], ["山梨県", "甲信越・北陸"], ["長野県", "甲信越・北陸"],
  ["岐阜県", "東海"], ["静岡県", "東海"], ["愛知県", "東海"], ["三重県", "東海"],
  ["滋賀県", "近畿"], ["京都府", "近畿"], ["兵庫県", "近畿"], ["奈良県", "近畿"], ["和歌山県", "近畿"], ["大阪府", "大阪"],
  ["鳥取県", "中国"], ["島根県", "中国"], ["岡山県", "中国"], ["広島県", "中国"], ["山口県", "中国"],
  ["徳島県", "四国"], ["香川県", "四国"], ["愛媛県", "四国"], ["高知県", "四国"],
  ["福岡県", "九州・沖縄"], ["佐賀県", "九州・沖縄"], ["長崎県", "九州・沖縄"], ["熊本県", "九州・沖縄"], ["大分県", "九州・沖縄"], ["宮崎県", "九州・沖縄"], ["鹿児島県", "九州・沖縄"], ["沖縄県", "九州・沖縄"]
]);
const REGION_ALIASES = new Map([
  ["北海道", "北海道・東北"], ["東北", "北海道・東北"],
  ["甲信越", "甲信越・北陸"], ["北陸", "甲信越・北陸"],
  ["中部", "東海"], ["九州", "九州・沖縄"]
]);
function canonicalRegion(region, prefecture) {
  return PREFECTURE_REGION.get(text(prefecture).trim()) || REGION_ALIASES.get(text(region).trim()) || text(region).trim();
}
const DATA_URL = "campaign_all.json?v=20261203-2";
const BASE_RATE_HISTORY_URL = "r1_data/base_rate_history.json?v=20261203-2";
const LATEST_UPDATE = {
  "publishedOn": "2026-12-03",
  "label": "12月2日全国巡回＋12月3日あおぞら銀行通常金利の補正",
  "expectedTotalRecords": 18507,
  "addedStartIndex": 17833,
  "addedCount": 671,
  "updatedCount": 145,
  "movedToBaseHistoryCount": 0,
  "ordinaryCampaignRetainedCount": 3,
  "ordinaryBaseAddedCount": 2724,
  "baseHistoryTotalCount": 36246,
  "reviewedInstitutionCount": 1017,
  "withheldInstitutionCount": 0,
  "segmentLabel": "全国・キャンペーン／普通預金／通常定期預金",
  "segmentMetricLabel": "巡回対象の金融機関",
  "primaryMetricLabel": "キャンペーン明細を追加",
  "leadText": "全国巡回で公式資料を比較し、新規キャンペーン・金利改定・受付終了を照合。通常の普通預金・定期預金は通常金利データベースへ反映し、旧条件は履歴に残しています。",
  "compactText": "キャンペーン追加671条件・既存更新140条件／通常金利追加2695条件（将来適用を含む）・募集期間・金利条件の異なる版は履歴を保存／あおぞら銀行BANK・有人店舗29条件を追加照合",
  "featuredInstitutions": [
    "JAあいち中央",
    "JAあいち豊田",
    "JAいしのまき",
    "JAいみず野",
    "JAいわみざわ",
    "JAうま",
    "JAおおいた",
    "JAくしろ丹頂",
    "JAくまがや",
    "JAこうか",
    "JAこまち",
    "JAしまね",
    "JAしもつけ",
    "JAたまな",
    "JAちばみどり",
    "JAながさき西海",
    "JAはが野",
    "JAびほろ",
    "JAふえふき",
    "JAみえきた",
    "JAみな穂",
    "JAめぐみの",
    "JAようてい",
    "JAよこすか葉山",
    "JAレーク滋賀",
    "JA佐賀市中央",
    "JA北いしかり",
    "JA壱岐市",
    "JA大北",
    "JA大潟村",
    "JA大阪中河内",
    "JA嬬恋村",
    "JA山梨みらい",
    "JA愛知みなみ",
    "JA愛知西",
    "JA新すながわ",
    "JA東とくしま",
    "JA東びわこ",
    "JA東京みらい",
    "JA東京むさし",
    "JA東京中央",
    "JA松任",
    "JA松本ハイランド",
    "JA梨北",
    "JA横浜",
    "JA淡路日の出",
    "JA町田市",
    "JA稲敷",
    "JA粕屋",
    "JA菊池",
    "JA赤城たちばな",
    "JA道央",
    "JA道東あさひ",
    "JA邑楽館林",
    "JA鶴岡",
    "SBI新生銀行",
    "auじぶん銀行",
    "あいち銀行",
    "あかぎ信用組合",
    "きらぼし銀行",
    "さがみ信用金庫",
    "しずおか焼津信用金庫",
    "のと共栄信用金庫",
    "はばたき信用組合",
    "ゆうちょ銀行",
    "りそな銀行",
    "アルプス中央信用金庫",
    "イオン銀行",
    "セブン銀行",
    "ドコモSMTBネット銀行",
    "ローソン銀行",
    "三井住友信託銀行",
    "中央労働金庫",
    "京滋信用組合",
    "京都信用金庫",
    "会津信用金庫",
    "会津商工信用組合",
    "信用組合愛知商銀",
    "八幡信用金庫",
    "利根郡信用金庫",
    "北洋銀行",
    "北郡信用組合",
    "北陸労働金庫",
    "十六銀行",
    "千葉信用金庫",
    "半田信用金庫",
    "名古屋銀行",
    "四国銀行",
    "埼玉りそな銀行",
    "大分信用金庫",
    "大分県信用組合",
    "大分銀行",
    "大垣共立銀行",
    "奈良信用金庫",
    "姫路信用金庫",
    "宮崎銀行",
    "富山県信用組合",
    "小松川信用金庫",
    "小浜信用金庫",
    "山形第一信用組合",
    "山形銀行",
    "川口信用金庫",
    "広島信用金庫",
    "広島銀行",
    "愛媛信用金庫",
    "愛知県中央信用組合",
    "新湊信用金庫",
    "新潟信用金庫",
    "新潟県労働金庫",
    "日高信用金庫",
    "朝銀西信用組合",
    "村上信用金庫",
    "東京ベイ信用金庫",
    "東北銀行",
    "東奥信用金庫",
    "東山口信用金庫",
    "東海労働金庫",
    "横浜銀行",
    "永和信用金庫",
    "池田泉州銀行",
    "滋賀県信用組合",
    "瀧野川信用金庫",
    "熊谷商工信用組合",
    "甲府信用金庫",
    "神戸信用金庫",
    "福井銀行",
    "福岡銀行",
    "福泉信用組合",
    "紀北信用金庫",
    "紀陽銀行",
    "群馬県信用組合",
    "萩山口信用金庫",
    "西兵庫信用金庫",
    "西日本シティ銀行",
    "西武信用金庫",
    "西海みずき信用組合",
    "豊川信用金庫",
    "豊田信用金庫",
    "近畿労働金庫",
    "遠軽信用金庫",
    "長野県労働金庫",
    "関信用金庫",
    "関西みらい銀行",
    "青い森信用金庫",
    "青森県信用組合",
    "静岡中央銀行",
    "静岡県労働金庫",
    "静岡県医師信用組合",
    "静岡銀行",
    "飛騨信用組合",
    "飯田信用金庫",
    "香川県信用組合",
    "高知銀行",
    "鳥取銀行",
    "鶴岡信用金庫",
    "鹿児島興業信用組合"
  ],
  "ordinaryAddedInstitutions": [
    "GMOあおぞらネット銀行",
    "JAあしきた",
    "JAいなば",
    "JAいみず野",
    "JAいわみざわ",
    "JAきたみらい",
    "JAくまがや",
    "JAさがみ",
    "JAなんと",
    "JAにしみの",
    "JAひまわり",
    "JAふかや",
    "JAみな穂",
    "JAゆうき青森",
    "JAアルプス",
    "JAセレサ川崎",
    "JA佐野",
    "JA十和田おいらせ",
    "JA大阪泉州",
    "JA尾道市",
    "JA市原市",
    "JA湘南",
    "JA相模原市",
    "JA碓氷安中",
    "JA能登わかば",
    "JA長崎せいひ",
    "SBI新生銀行",
    "SBJ銀行",
    "auじぶん銀行",
    "あおぞら銀行",
    "おかやま信用金庫",
    "しずおか焼津信用金庫",
    "たちばな信用金庫",
    "にいかわ信用金庫",
    "のと共栄信用金庫",
    "はくさん信用金庫",
    "りそな銀行",
    "アルプス中央信用金庫",
    "イオン銀行",
    "オリックス銀行",
    "ローソン銀行",
    "七十七銀行",
    "三島信用金庫",
    "三条信用金庫",
    "両備信用組合",
    "中ノ郷信用組合",
    "中南信用金庫",
    "中国労働金庫",
    "丸八信用組合",
    "京都中央信用金庫",
    "京都信用金庫",
    "京都北都信用金庫",
    "仙台銀行",
    "伊達信用金庫",
    "会津商工信用組合",
    "但馬信用金庫",
    "佐原信用金庫",
    "佐野信用金庫",
    "八十二長野銀行",
    "利根郡信用金庫",
    "北九州銀行",
    "北伊勢上野信用金庫",
    "北日本銀行",
    "北海道労働金庫",
    "北郡信用組合",
    "北陸労働金庫",
    "十六銀行",
    "千葉興業銀行",
    "南都銀行",
    "古川信用組合",
    "君津信用組合",
    "四国労働金庫",
    "埼玉信用組合",
    "埼玉縣信用金庫",
    "大光銀行",
    "大分県信用組合",
    "大分銀行",
    "大同信用組合",
    "大地みらい信用金庫",
    "大垣共立銀行",
    "大川信用金庫",
    "大阪シティ信用金庫",
    "大阪信用金庫",
    "大阪商工信用金庫",
    "奈良信用金庫",
    "姫路信用金庫",
    "富士信用金庫",
    "富山信用金庫",
    "富山県医師信用組合",
    "富山銀行",
    "小松川信用金庫",
    "小浜信用金庫",
    "山口銀行",
    "山形第一信用組合",
    "山形銀行",
    "川口信用金庫",
    "広島県信用組合",
    "徳島大正銀行",
    "愛媛信用金庫",
    "愛知県医師信用組合",
    "文化産業信用組合",
    "新井信用金庫",
    "日田信用金庫",
    "日高信用金庫",
    "朝日信用金庫",
    "朝銀西信用組合",
    "札幌中央信用組合",
    "東京信用金庫",
    "東京消防信用組合",
    "東和銀行",
    "東山口信用金庫",
    "東日本銀行",
    "松本信用金庫",
    "楽天銀行",
    "武蔵野銀行",
    "毎日信用組合",
    "水島信用金庫",
    "永和信用金庫",
    "池田泉州銀行",
    "沖縄県労働金庫",
    "沖縄銀行",
    "沼津信用金庫",
    "津山信用金庫",
    "湖東信用金庫",
    "湘南信用金庫",
    "滋賀県信用組合",
    "滋賀銀行",
    "瀧野川信用金庫",
    "熊谷商工信用組合",
    "玉島信用金庫",
    "百五銀行",
    "知多信用金庫",
    "石川県医師信用組合",
    "碧海信用金庫",
    "神奈川銀行",
    "神戸信用金庫",
    "神戸市職員信用組合",
    "福井銀行",
    "福岡県庁信用組合",
    "福島信用金庫",
    "福泉信用組合",
    "筑波銀行",
    "米子信用金庫",
    "紀陽銀行",
    "網走信用金庫",
    "群馬県信用組合",
    "群馬銀行",
    "肥後銀行",
    "芝信用金庫",
    "茨城県信用組合",
    "萩山口信用金庫",
    "西中国信用金庫",
    "西京銀行",
    "豊和銀行",
    "豊橋商工信用組合",
    "足利小山信用金庫",
    "足利銀行",
    "足立成和信用金庫",
    "近畿労働金庫",
    "近畿産業信用組合",
    "遠軽信用金庫",
    "都留信用組合",
    "野村信託銀行",
    "銚子信用金庫",
    "長崎県医師信用組合",
    "長浜信用金庫",
    "長野信用金庫",
    "長野県労働金庫",
    "関西みらい銀行",
    "阿南信用金庫",
    "阿波銀行",
    "静岡県医師信用組合",
    "静清信用金庫",
    "須賀川信用金庫",
    "飛騨信用組合",
    "飯能信用金庫",
    "香川銀行",
    "高山信用金庫",
    "高崎信用金庫",
    "鳥取信用金庫",
    "鳥取銀行",
    "鶴岡信用金庫",
    "鹿児島信用金庫",
    "鹿児島興業信用組合",
    "鹿児島銀行"
  ],
  "updatedRecordKeys": [
    "山形第一信用組合␟新規先定期預金増強キャンペーン␟2026-05-15␟2026-11-30␟1年␟年0.750%␟␟https://www.yamagatadaiichi.com/pdf/teiki_sinkisaki202609.pdf",
    "山形第一信用組合␟新規先定期預金増強キャンペーン␟2026-05-15␟2026-11-30␟1年␟年0.850%␟␟https://www.yamagatadaiichi.com/pdf/teiki_sinkisaki202609.pdf",
    "山形第一信用組合␟新規先定期預金増強キャンペーン␟2026-05-15␟2026-11-30␟2年␟年1.000%␟␟https://www.yamagatadaiichi.com/pdf/teiki_sinkisaki202609.pdf",
    "山形第一信用組合␟新規先定期預金増強キャンペーン␟2026-05-15␟2026-11-30␟2年␟年1.100%␟␟https://www.yamagatadaiichi.com/pdf/teiki_sinkisaki202609.pdf",
    "山形第一信用組合␟新規先定期預金増強キャンペーン␟2026-05-15␟2026-11-30␟3年␟年1.225%␟␟https://www.yamagatadaiichi.com/pdf/teiki_sinkisaki202609.pdf",
    "山形第一信用組合␟新規先定期預金増強キャンペーン␟2026-05-15␟2026-11-30␟3年␟年1.325%␟␟https://www.yamagatadaiichi.com/pdf/teiki_sinkisaki202609.pdf",
    "山形第一信用組合␟新規先定期預金増強キャンペーン␟2026-05-15␟2026-11-30␟5年␟年1.250%␟␟https://www.yamagatadaiichi.com/pdf/teiki_sinkisaki202609.pdf",
    "山形第一信用組合␟新規先定期預金増強キャンペーン␟2026-05-15␟2026-11-30␟5年␟年1.350%␟␟https://www.yamagatadaiichi.com/pdf/teiki_sinkisaki202609.pdf",
    "香川銀行␟香川銀行 セルフうどん支店超金利トッピング定期預金␟2026-07-13␟␟1年␟年1.40％␟␟https://www2.kagawabank.co.jp/rate/pcyokin.asp#udon",
    "SBI新生銀行␟SBI新生銀行 スタートアップ円定期預金3カ月/1年!␟2026-06-10␟␟1年␟1.40％␟␟https://www.sbishinseibank.co.jp/retail/yen/beginner/",
    "SBI新生銀行␟SBI新生銀行 スタートアップ円定期預金3カ月/1年!␟2026-06-10␟␟3か月␟1.00％␟␟https://www.sbishinseibank.co.jp/retail/yen/beginner/",
    "SBI新生銀行␟SBI新生銀行 パワーダイレクト30/100␟2023-07-03␟␟1か月␟0.05％␟␟https://www.sbishinseibank.co.jp/rate_list/yen.html#yen_teiki_30",
    "SBI新生銀行␟SBI新生銀行 パワーダイレクト30/100␟2023-07-03␟␟1年␟0.05％␟␟https://www.sbishinseibank.co.jp/rate_list/yen.html#yen_teiki_30",
    "SBI新生銀行␟SBI新生銀行 パワーダイレクト30/100␟2023-07-03␟␟2年␟0.10％␟␟https://www.sbishinseibank.co.jp/rate_list/yen.html#yen_teiki_30",
    "SBI新生銀行␟SBI新生銀行 パワーダイレクト30/100␟2023-07-03␟␟3か月␟0.05％␟␟https://www.sbishinseibank.co.jp/rate_list/yen.html#yen_teiki_30",
    "SBI新生銀行␟SBI新生銀行 パワーダイレクト30/100␟2023-07-03␟␟3年␟0.30％␟␟https://www.sbishinseibank.co.jp/rate_list/yen.html#yen_teiki_30",
    "SBI新生銀行␟SBI新生銀行 パワーダイレクト30/100␟2023-07-03␟␟4年␟0.15％␟␟https://www.sbishinseibank.co.jp/rate_list/yen.html#yen_teiki_30",
    "SBI新生銀行␟SBI新生銀行 パワーダイレクト30/100␟2023-07-03␟␟5年␟0.40％␟␟https://www.sbishinseibank.co.jp/rate_list/yen.html#yen_teiki_30",
    "SBI新生銀行␟SBI新生銀行 パワーダイレクト30/100␟2023-07-03␟␟6か月␟0.05％␟␟https://www.sbishinseibank.co.jp/rate_list/yen.html#yen_teiki_30",
    "SBI新生銀行␟SBI新生銀行 パワーダイレクト30/100␟2026-07-01␟␟1か月␟0.500％␟␟https://www.sbishinseibank.co.jp/rate_list/yen.html#yen_teiki_30",
    "SBI新生銀行␟SBI新生銀行 パワーダイレクト30/100␟2026-07-01␟␟1年␟1.200％␟␟https://www.sbishinseibank.co.jp/rate_list/yen.html#yen_teiki_30",
    "SBI新生銀行␟SBI新生銀行 パワーダイレクト30/100␟2026-07-01␟␟2年␟1.200％␟␟https://www.sbishinseibank.co.jp/rate_list/yen.html#yen_teiki_30",
    "SBI新生銀行␟SBI新生銀行 パワーダイレクト30/100␟2026-07-01␟␟3か月␟1.000％␟␟https://www.sbishinseibank.co.jp/rate_list/yen.html#yen_teiki_30",
    "SBI新生銀行␟SBI新生銀行 パワーダイレクト30/100␟2026-07-01␟␟3年␟1.500％␟␟https://www.sbishinseibank.co.jp/rate_list/yen.html#yen_teiki_30",
    "SBI新生銀行␟SBI新生銀行 パワーダイレクト30/100␟2026-07-01␟␟4年␟1.500％␟␟https://www.sbishinseibank.co.jp/rate_list/yen.html#yen_teiki_30",
    "SBI新生銀行␟SBI新生銀行 パワーダイレクト30/100␟2026-07-01␟␟5年␟1.800％␟␟https://www.sbishinseibank.co.jp/rate_list/yen.html#yen_teiki_30",
    "SBI新生銀行␟SBI新生銀行 パワーダイレクト30/100␟2026-07-01␟␟6か月␟1.000％␟␟https://www.sbishinseibank.co.jp/rate_list/yen.html#yen_teiki_30",
    "SBI新生銀行␟SBI新生銀行 店頭限定スタートアップ円定期預金3カ月/1年!␟2026-06-10␟␟1年␟中止␟␟https://www.sbishinseibank.co.jp/service/tenpo_sup_ytd/",
    "SBI新生銀行␟SBI新生銀行 店頭限定スタートアップ円定期預金3カ月/1年!␟2026-06-10␟␟3か月␟1.10％␟␟https://www.sbishinseibank.co.jp/service/tenpo_sup_ytd/",
    "信用組合愛知商銀␟年金定期預金「雅」␟2026-08-10␟2027-03-31␟1年␟年1.60%␟非組合員向け1年ものの適用金利。お利息には20.315%（国税15.315%、地方税5%）の源泉分離課税が適用。␟https://www.a-sg.jp/deposit/miyabi/img/miyabi.jpg",
    "信用組合愛知商銀␟年金定期預金「雅」␟2026-08-10␟2027-03-31␟1年␟年1.80%␟組合員向け1年ものの適用金利。お利息には20.315%（国税15.315%、地方税5%）の源泉分離課税が適用。␟https://www.a-sg.jp/deposit/miyabi/img/miyabi.jpg",
    "豊田信用金庫␟豊田信用金庫 相続定期預金␟2026-04-01␟2027-03-31␟6か月␟0.80％␟␟",
    "静岡中央銀行␟バースデープラス定期預金␟2026-03-01␟2027-03-31␟１年( 自動継続扱い・利払式)␟スーパー定期（１年）の店頭表示金利 ＋年0.25%␟当行で公的年金をお受け取り中はスーパー定期（１年）の店頭表示金利＋年0.25%（2026年3月1日現在の店頭表示金利0.4%適用時は年0.65%（税引前））␟https://www.shizuokachuo-bank.co.jp/pdf/bd_teiki_flyer.pdf?202602=",
    "静岡中央銀行␟年金定期バースデー1000␟2026-03-01␟2027-03-31␟1年(初回満期日は1年以上2年未満・自動継続扱い・利払式)␟スーパー定期（１年）の店頭表示金利 ＋年0.40%␟当行で公的年金をお受け取り中はスーパー定期（１年）の店頭表示金利＋年0.40%（2026年3月1日現在の店頭表示金利0.4%適用時は年0.8%（税引前））␟https://www.shizuokachuo-bank.co.jp/pdf/bd_teiki_flyer.pdf?202602=",
    "静岡中央銀行␟静岡中央銀行 短期運用型退職金定期預金 ひとまずプラン␟2017-10-01␟␟3か月␟1.20％␟␟",
    "静岡中央銀行␟静岡中央銀行 短期運用型退職金定期預金 ひとまずプラン␟2017-10-01␟␟6か月␟0.70％␟␟",
    "静岡中央銀行␟静岡中央銀行 短期運用型退職金定期預金 ひとまずプラン␟2025-04-01␟␟3か月␟0.70％←0.80％ 2022/04/01から␟␟",
    "静岡中央銀行␟静岡中央銀行 短期運用型退職金定期預金 ひとまずプラン␟2025-04-01␟␟3か月␟0.80％␟␟",
    "静岡中央銀行␟静岡中央銀行 短期運用型退職金定期預金 ひとまずプラン␟2025-04-01␟␟3か月␟1.20％←0.70％ 2025/04/01から␟␟",
    "静岡県医師信用組合␟静岡県医師信用組合 定期預金プレミアムWith␟2026-04-01␟2027-03-31␟1年␟年1.00％␟Aプラン␟https://www.shizuokaishin.co.jp/common/images/260528_PremiumWith.pdf",
    "静岡県医師信用組合␟静岡県医師信用組合 定期預金プレミアムWith␟2026-04-01␟2027-03-31␟1年␟年1.30％␟Sプラン␟https://www.shizuokaishin.co.jp/common/images/260528_PremiumWith.pdf",
    "富山信用金庫␟富山信用金庫 退職金専用定期預金␟2025-03-28␟␟3か月␟年1.00％␟␟https://www.shinkin.co.jp/tomishin/customers/save/detail/taisyokukin.html",
    "北陸労働金庫␟2026年度退職金専用定期預金␟2026-04-01␟2027-03-31␟1年␟定期預金1年もの店頭表示金利＋上乗せ金利0.375％␟上乗せ金利の適用は当初預入期間1年みで、自動継続の適用金利は継続日時点の1年ものの店頭表示金利となります。␟https://hokuriku.rokin.or.jp/deposit/severance.html",
    "北陸労働金庫␟2026年度退職金専用定期預金␟2026-04-01␟2027-03-31␟3ヵ月␟定期預金3ヵ月もの店頭表示金利＋上乗せ金利1.00％␟上乗せ金利の適用は当初預入期間3ヵ月のみで、自動継続時の適用金利は継続日時点の3ヵ月ものの店頭表示金利となります。␟https://hokuriku.rokin.or.jp/deposit/severance.html",
    "北陸労働金庫␟北陸ろうきん創立25周年記念 第2弾 定期預金キャンペーン␟2026-10-01␟2026-11-30␟1年␟年0.85％␟スーパー定期1年 店頭表示金利（年0.50%、2026年10月1日現在）＋上乗せ金利 年0.35%。金利の上乗せは初回満期日まで（満期日以降は満期日時点の店頭表示金利が適用）。␟https://hokuriku.rokin.or.jp/promotion/images/25th_fixed/image02.jpg?2609=",
    "北陸労働金庫␟北陸ろうきん創立25周年記念 第2弾 定期預金キャンペーン␟2026-10-01␟2026-11-30␟3年␟年1.25％␟スーパー定期3年 店頭表示金利（年0.70%、2026年10月1日現在）＋上乗せ金利 年0.55%。金利の上乗せは初回満期日まで（満期日以降は満期日時点の店頭表示金利が適用）。␟https://hokuriku.rokin.or.jp/promotion/images/25th_fixed/image02.jpg?2609=",
    "北陸労働金庫␟北陸ろうきん創立25周年記念 第2弾 定期預金キャンペーン␟2026-10-01␟2026-11-30␟5年␟年1.45％␟スーパー定期5年 店頭表示金利（年0.80%、2026年10月1日現在）＋上乗せ金利 年0.65%。金利の上乗せは初回満期日まで（満期日以降は満期日時点の店頭表示金利が適用）。␟https://hokuriku.rokin.or.jp/promotion/images/25th_fixed/image02.jpg?2609=",
    "小浜信用金庫␟小浜信用金庫 地域子育て見守り隊！サステ育（いく）定期␟2026-07-13␟2026-11-23␟1年␟店頭表示金利＋0.15％␟寄付付き・子育て世帯限定␟https://www.shinkin.co.jp/obama/pdf/newsrelease_sasuteiku.pdf",
    "小浜信用金庫␟小浜信用金庫 地域子育て見守り隊！サステ育（いく）積金␟2026-07-13␟2026-11-23␟3年以上7年以内␟店頭表示金利＋0.15％␟寄付付き・子育て世帯限定␟https://www.shinkin.co.jp/obama/pdf/newsrelease_sasuteiku.pdf",
    "福泉信用組合␟福泉信用組合 プレ100周年記念キャンペーン 新規優遇定期預金␟2026-12-01␟2027-03-31␟1年␟年0.90％␟期間別固定金利␟https://fukusen.jp/CMSF/uploads/hpr08-004.pdf",
    "JA淡路日の出␟ATM定期貯金␟2026-10-01␟2027-03-31␟1年␟年店頭表示金利プラス0.20%␟特別金利の適用は、初回満期日までとなります。␟https://www.ja-awajihinode.com/jabank/pdf/campaign/net-teiki.pdf",
    "JA淡路日の出␟ネットバンク定期貯金␟2026-10-01␟2027-03-31␟1年␟年店頭表示金利プラス0.20%␟特別金利の適用は、初回満期日までとなります。20万円未満の定期貯金は、店頭表示金利でお預かりいたします。␟https://www.ja-awajihinode.com/jabank/pdf/campaign/net-teiki.pdf",
    "姫路信用金庫␟ひめしん通帳アプリ特別金利定期預金␟2026-09-01␟2027-03-31␟1年␟0.500％␟・個人のみ(個人事業主を含む)で18歳以上かつ「通帳レス口座(総合口座)」を保 / ご利用の18歳以上個人(個人事業主を / (但し、個人事業主の事業用普通預金口座␟https://www.shinkin.co.jp/himeshin/savings/pdf/cpn_tsuchoapp.pdf",
    "姫路信用金庫␟ひめしん通帳アプリ特別金利定期預金␟2026-09-01␟2027-03-31␟1年␟0.50％␟・個人のみ(個人事業主を含む)で18歳以上かつ「通帳レス口座(総合口座)」を保 / ご利用の18歳以上個人(個人事業主を / (但し、個人事業主の事業用普通預金口座␟https://www.shinkin.co.jp/himeshin/savings/pdf/cpn_tsuchoapp.pdf",
    "姫路信用金庫␟ひめしん通帳アプリ特別金利定期預金␟2026-09-01␟2027-03-31␟3年␟0.500％␟・個人のみ(個人事業主を含む)で18歳以上かつ「通帳レス口座(総合口座)」を保 / ご利用の18歳以上個人(個人事業主を / (但し、個人事業主の事業用普通預金口座␟https://www.shinkin.co.jp/himeshin/savings/pdf/cpn_tsuchoapp.pdf",
    "姫路信用金庫␟ひめしん通帳アプリ特別金利定期預金␟2026-09-01␟2027-03-31␟3年␟0.50％␟・個人のみ(個人事業主を含む)で18歳以上かつ「通帳レス口座(総合口座)」を保 / ご利用の18歳以上個人(個人事業主を / (但し、個人事業主の事業用普通預金口座␟https://www.shinkin.co.jp/himeshin/savings/pdf/cpn_tsuchoapp.pdf",
    "姫路信用金庫␟ひめしん通帳アプリ特別金利定期預金␟2026-09-01␟2027-03-31␟5年␟0.500％␟・個人のみ(個人事業主を含む)で18歳以上かつ「通帳レス口座(総合口座)」を保 / ご利用の18歳以上個人(個人事業主を / (但し、個人事業主の事業用普通預金口座␟https://www.shinkin.co.jp/himeshin/savings/pdf/cpn_tsuchoapp.pdf",
    "姫路信用金庫␟ひめしん通帳アプリ特別金利定期預金␟2026-09-01␟2027-03-31␟5年␟0.50％␟・個人のみ(個人事業主を含む)で18歳以上かつ「通帳レス口座(総合口座)」を保 / ご利用の18歳以上個人(個人事業主を / (但し、個人事業主の事業用普通預金口座␟https://www.shinkin.co.jp/himeshin/savings/pdf/cpn_tsuchoapp.pdf",
    "姫路信用金庫␟特別金利スーパー定期預金「ひめしんしらさぎプレミアム」␟2026-09-01␟2027-03-31␟10年␟0.400％␟・個人(個人事業主を含む)で以下のいずれかに当てはまる方 / ○当金庫の出資会員の方␟https://www.shinkin.co.jp/himeshin/savings/pdf/cpn_premium.pdf",
    "姫路信用金庫␟特別金利スーパー定期預金「ひめしんしらさぎプレミアム」␟2026-09-01␟2027-03-31␟1年␟0.400％␟・個人(個人事業主を含む)で以下のいずれかに当てはまる方 / ○当金庫の出資会員の方␟https://www.shinkin.co.jp/himeshin/savings/pdf/cpn_premium.pdf",
    "姫路信用金庫␟特別金利スーパー定期預金「ひめしんしらさぎプレミアム」␟2026-09-01␟2027-03-31␟3年␟0.400％␟・個人(個人事業主を含む)で以下のいずれかに当てはまる方 / ○当金庫の出資会員の方␟https://www.shinkin.co.jp/himeshin/savings/pdf/cpn_premium.pdf",
    "姫路信用金庫␟特別金利スーパー定期預金「ひめしんしらさぎプレミアム」␟2026-09-01␟2027-03-31␟5年␟0.400％␟・個人(個人事業主を含む)で以下のいずれかに当てはまる方 / ○当金庫の出資会員の方␟https://www.shinkin.co.jp/himeshin/savings/pdf/cpn_premium.pdf",
    "千葉信用金庫␟出資会員限定 金利優遇定期預金␟2026-04-01␟2027-03-31␟1年␟年0.650％（税引後 個人:年0.517％ 法人:年0.550％）␟令和8年4月1日現在の金利です。初回満期日まで上記利率を適用いたします。初回満期日以降は、同じ期間のスーパー定期または大口定期に自動継続されます。自動継続後の適用金利は、継続日における同一商品の店頭表示金利となります。␟https://www.shinkin.co.jp/chibaskb/news/pdf/news_kaiinteiki20260401.pdf",
    "千葉信用金庫␟出資会員限定 金利優遇定期預金␟2026-04-01␟2027-03-31␟3年␟年1.000％（税引後 個人:年0.797％ 法人:年0.847％）␟令和8年4月1日現在の金利です。初回満期日まで上記利率を適用いたします。初回満期日以降は、同じ期間のスーパー定期または大口定期に自動継続されます。自動継続後の適用金利は、継続日における同一商品の店頭表示金利となります。␟https://www.shinkin.co.jp/chibaskb/news/pdf/news_kaiinteiki20260401.pdf",
    "千葉信用金庫␟出資会員限定 金利優遇定期預金␟2026-04-01␟2027-03-31␟5年␟年1.200％（税引後 個人:年0.956％ 法人:年1.016％）␟令和8年4月1日現在の金利です。初回満期日まで上記利率を適用いたします。初回満期日以降は、同じ期間のスーパー定期または大口定期に自動継続されます。自動継続後の適用金利は、継続日における同一商品の店頭表示金利となります。␟https://www.shinkin.co.jp/chibaskb/news/pdf/news_kaiinteiki20260401.pdf",
    "飯能信用金庫␟年金定期預金␟␟␟1年␟店頭表示金利に年0.2％（税引前）を上乗せ␟お預入時の店頭表示金利に年0.2％（税引前）を上乗せした金利を満期日まで適用␟https://www.shinkin.co.jp/hanno/personal/savings/nenkin_teiki/pdf/leaflet.pdf",
    "飯能信用金庫␟年金定期預金␟␟␟2年␟預入時の店頭表示金利＋0.2%␟預入時の店頭表示金利に０．２％を上乗せした金利を満期日まで適用します。␟https://www.shinkin.co.jp/hanno/personal/savings/nenkin_teiki/pdf/guide.pdf",
    "飯能信用金庫␟年金定期預金␟␟␟3年␟預入時の店頭表示金利＋0.2%␟預入時の店頭表示金利に０．２％を上乗せした金利を満期日まで適用します。␟https://www.shinkin.co.jp/hanno/personal/savings/nenkin_teiki/pdf/guide.pdf",
    "さがみ信用金庫␟プレ年金定期預金␟2026-04-01␟2027-03-31␟1年␟年0.775%（税引後 年0.61755875%）␟固定金利␟https://www.shinkin.co.jp/sagami/deposit/prepension/index.shtml",
    "さがみ信用金庫␟年金定期預金␟2026-04-01␟2027-03-31␟1年␟年0.800%（税引後 年0.63748%）␟固定金利␟https://www.shinkin.co.jp/sagami/deposit/pension/index.shtml",
    "さがみ信用金庫␟退職金定期預金␟2026-04-01␟2027-03-31␟1年␟年0.800%（税引後 年0.63748%）␟固定金利␟https://www.shinkin.co.jp/sagami/deposit/resignation/index.shtml",
    "静岡中央銀行␟安心セカンドライフプラン 長期運用型退職金定期預金（あんしんプラン）␟2026-04-01␟2027-03-31␟3年␟スーパー定期3年・300万円以上の店頭表示金利＋年0.30％␟店頭申込、1人1回限り。␟https://www.shizuokachuo-bank.co.jp/kojin/tameru/second_life.html",
    "静岡中央銀行␟安心セカンドライフプラン 長期運用型退職金定期預金（あんしんプラン）␟2026-04-01␟2027-03-31␟5年␟スーパー定期5年・300万円以上の店頭表示金利＋年0.30％␟店頭申込、1人1回限り。␟https://www.shizuokachuo-bank.co.jp/kojin/tameru/second_life.html",
    "JA道央␟合併25周年記念定期貯金キャンペーン 第2弾␟2026-10-01␟2026-12-30␟1年␟年1.00％␟新規資金のみ。窓口限定、自動継続。募集総額55億円で終了。␟https://www.ja-douou.or.jp/business/jabank/save/kinenteikichokin2",
    "長野県労働金庫␟金利上乗せ定期預金キャンペーン␟2026-10-19␟2027-01-29␟1年␟年0.800%␟店頭表示金利0.500%＋上乗せ年0.300%␟https://www.nagano-rokin.co.jp/campaign/winter2026",
    "長野県労働金庫␟金利上乗せ定期預金キャンペーン␟2026-10-19␟2027-01-29␟3年␟年1.050%␟店頭表示金利0.750%＋上乗せ年0.300%␟https://www.nagano-rokin.co.jp/campaign/winter2026",
    "ゆうちょ銀行␟ゆうちょでNISAキャンペーン␟2026-12-01␟2027-06-30␟3か月␟店頭表示金利＋年2.5%␟当初3か月間のみ適用。以降は店頭表示金利。自動継続扱い、担保定期貯金も対象␟https://www.jp-bank.japanpost.jp/news/2026/news_id002507.html",
    "ゆうちょ銀行␟ゆうちょでこどもNISAキャンペーン␟2027-01-04␟2027-01-03␟3か月␟店頭表示金利＋年2.5%␟当初3か月間のみ適用。以降は店頭表示金利。自動継続扱い、担保定期貯金も対象␟https://www.jp-bank.japanpost.jp/news/2026/news_id002507.html",
    "西武信用金庫␟地域みらい定期預金␟2026-10-01␟2026-12-30␟1年␟年0.888%␟初回満期日まで適用。税引後利息の10%を地域みらい助成金へ寄付␟https://www.shinkin.co.jp/seibu/information/campaign/2026/chikimiraiteiki",
    "静岡銀行␟しずぎんダイレクト専用定期預金␟2026-10-01␟2027-03-31␟1年␟年0.725%␟初回預入期間のみ。継続後は継続日の店頭表示金利␟https://www.shizuokabank.co.jp/lp/direct_cp_202604/index.html",
    "静岡銀行␟しずぎんダイレクト専用定期預金␟2026-10-01␟2027-03-31␟3年␟年1.075%␟初回預入期間のみ。継続後は継続日の店頭表示金利␟https://www.shizuokabank.co.jp/lp/direct_cp_202604/index.html",
    "静岡銀行␟しずぎんダイレクト専用定期預金␟2026-10-01␟2027-03-31␟5年␟年1.375%␟初回預入期間のみ。継続後は継続日の店頭表示金利␟https://www.shizuokabank.co.jp/lp/direct_cp_202604/index.html",
    "豊川信用金庫␟豊川信用金庫アプリ定期預金␟2026-11-01␟2027-03-31␟1年␟年1.500％␟アプリ限定・自動継続、初回満期まで␟https://www.kawa-shin.co.jp/_news/contents/21455/20261027_kawashinapuriteikiyokin.pdf",
    "福井銀行␟ふくぎん冬の定期預金キャンペーン2026␟2026-11-16␟2027-01-29␟1年␟年1.10％␟通常条件。初回満期日まで␟https://www.fukuibank.co.jp/campaign/fuyu2026/",
    "福井銀行␟ふくぎん冬の定期預金キャンペーン2026␟2026-11-16␟2027-01-29␟1年␟年1.25％␟給与または年金受取優遇。初回満期日まで␟https://www.fukuibank.co.jp/campaign/fuyu2026/",
    "福井銀行␟ふくぎん冬の定期預金キャンペーン2026␟2026-11-16␟2027-01-29␟3年␟年1.50％␟通常条件。初回満期日まで␟https://www.fukuibank.co.jp/campaign/fuyu2026/",
    "福井銀行␟ふくぎん冬の定期預金キャンペーン2026␟2026-11-16␟2027-01-29␟3年␟年1.65％␟給与または年金受取優遇。初回満期日まで␟https://www.fukuibank.co.jp/campaign/fuyu2026/",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟1年␟年1.00％␟税引前年率。。定期貯金新規契約・10万円以上。追加取引上乗せなし。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟1年␟年1.10％␟税引前年率。。定期貯金新規契約・10万円以上。年金受取・JAカード・投資信託のいずれか契約（新規申込も可）で0.10％上乗せ。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟2年␟年1.15％␟税引前年率。。定期貯金新規契約・10万円以上。追加取引上乗せなし。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟2年␟年1.25％␟税引前年率。。定期貯金新規契約・10万円以上。年金受取・JAカード・投資信託のいずれか契約（新規申込も可）で0.10％上乗せ。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟3年␟年1.30％␟税引前年率。。定期貯金新規契約・10万円以上。追加取引上乗せなし。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟4年␟年1.50％␟税引前年率。。定期貯金新規契約・10万円以上。追加取引上乗せなし。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟4年␟年1.60％␟税引前年率。。定期貯金新規契約・10万円以上。年金受取・JAカード・投資信託のいずれか契約（新規申込も可）で0.10％上乗せ。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟5年␟年1.70％␟税引前年率。。定期貯金新規契約・10万円以上。追加取引上乗せなし。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟5年␟年1.80％␟税引前年率。。定期貯金新規契約・10万円以上。年金受取・JAカード・投資信託のいずれか契約（新規申込も可）で0.10％上乗せ。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟1年␟年0.90％␟税引前年率。。既存定期貯金を10万円以上増額。追加取引上乗せなし。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟1年␟年1.00％␟税引前年率。。既存定期貯金を10万円以上増額。年金受取・JAカード・投資信託のいずれか契約（新規申込も可）で0.10％上乗せ。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟2年␟年1.05％␟税引前年率。。既存定期貯金を10万円以上増額。追加取引上乗せなし。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟3年␟年1.20％␟税引前年率。。既存定期貯金を10万円以上増額。追加取引上乗せなし。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟3年␟年1.30％␟税引前年率。。既存定期貯金を10万円以上増額。年金受取・JAカード・投資信託のいずれか契約（新規申込も可）で0.10％上乗せ。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟4年␟年1.40％␟税引前年率。。既存定期貯金を10万円以上増額。追加取引上乗せなし。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟4年␟年1.50％␟税引前年率。。既存定期貯金を10万円以上増額。年金受取・JAカード・投資信託のいずれか契約（新規申込も可）で0.10％上乗せ。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟5年␟年1.60％␟税引前年率。。既存定期貯金を10万円以上増額。追加取引上乗せなし。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "旭川信用金庫␟みらいプレミアム定期␟2026-11-20␟2027-01-29␟3年␟2％␟3年・複利␟https://www.shinkin.co.jp/ask/assets/pdf/asset/premiam_2611.pdf",
    "大分銀行␟ウィンターキャンペーン2026 Plus␟2026-11-16␟2027-01-29␟1年␟1.45％␟1年・単利␟https://www.oitabank.co.jp/rewards/campaign/winterplus/",
    "大分銀行␟ウィンターキャンペーン2026 Plus␟2026-11-16␟2027-01-29␟3年␟1.8％␟3年・複利␟https://www.oitabank.co.jp/rewards/campaign/winterplus/",
    "大分銀行␟ウィンターキャンペーン2026 Plus␟2026-11-16␟2027-01-29␟5年␟2％␟5年・複利␟https://www.oitabank.co.jp/rewards/campaign/winterplus/",
    "JAはが野␟JAバンク栃木 冬の定期貯金キャンペーン2026␟2026-11-02␟2027-01-29␟1年␟預入時の約定利率（資料に数値未掲載）␟1年単利・自動継続␟https://www.ja-hagano.or.jp/cms/wp-content/uploads/2026/11/商品概要説明書.pdf",
    "甲府信用金庫␟第3回 応援しよう！クィーンビーズ定期預金␟2026-12-01␟2027-02-26␟6か月以上1年未満␟0.7％␟個人・新型複利定期␟https://www.kofushinkin.co.jp/15oshirase/files/pressrelease20261120_qb.pdf",
    "甲府信用金庫␟第3回 応援しよう！クィーンビーズ定期預金␟2026-12-01␟2027-02-26␟1年以上2年未満␟1％␟個人・新型複利定期␟https://www.kofushinkin.co.jp/15oshirase/files/pressrelease20261120_qb.pdf",
    "甲府信用金庫␟第3回 応援しよう！クィーンビーズ定期預金␟2026-12-01␟2027-02-26␟2年以上3年未満␟1.1％␟個人・新型複利定期␟https://www.kofushinkin.co.jp/15oshirase/files/pressrelease20261120_qb.pdf",
    "甲府信用金庫␟第3回 応援しよう！クィーンビーズ定期預金␟2026-12-01␟2027-02-26␟3年␟1.25％␟個人・新型複利定期␟https://www.kofushinkin.co.jp/15oshirase/files/pressrelease20261120_qb.pdf",
    "甲府信用金庫␟第3回 応援しよう！クィーンビーズ定期預金␟2026-12-01␟2027-02-26␟1年␟1％␟個人・法人・スーパー定期単利␟https://www.kofushinkin.co.jp/15oshirase/files/pressrelease20261120_qb.pdf",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟3年␟1.4％␟税引前年率。。定期貯金新規契約・10万円以上。年金受取・JAカード・投資信託のいずれか契約（新規申込も可）で0.10％上乗せ。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟2年␟1.15％␟税引前年率。。既存定期貯金を10万円以上増額。年金受取・JAカード・投資信託のいずれか契約（新規申込も可）で0.10％上乗せ。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "JA菊池␟Winter Campaign 2026␟2026-11-09␟2027-01-29␟5年␟1.7％␟税引前年率。。既存定期貯金を10万円以上増額。年金受取・JAカード・投資信託のいずれか契約（新規申込も可）で0.10％上乗せ。公式HTML本文の新規／増額別5年限と追加取引条件を別行に展開。投資信託が必須ではなく年金・JAカードでも上乗せ可能。␟https://jakikuchi.jp/175786.html",
    "大分県信用組合␟ゆふいんの森定期預金␟2026-02-02␟2026-12-30␟5年␟1％␟税引前年率。。6月改訂の原本は12月30日まで。古い6月30日終了の資料ではなく最新版を採用。初回のみ。␟https://www.oita-kenshin.co.jp/deposit/documents/limited_yufuin.pdf",
    "大分県信用組合␟ゆふいんの森定期預金␟2026-02-02␟2026-12-30␟10年␟1.85％␟税引前年率。。6月改訂の原本は12月30日まで。古い6月30日終了の資料ではなく最新版を採用。初回のみ。␟https://www.oita-kenshin.co.jp/deposit/documents/limited_yufuin.pdf",
    "富山県信用組合␟初めてお取引された方限定定期預金（ウインターキャンペーン2026）␟2026-11-24␟2027-01-29␟6か月␟年2.4％␟税引前年率。PDF下段の別商品。募集総額20億円はこの限定商品にのみ適用し、HOPEの総額へ転記しない。6か月2.40％・1年1.20％の交点を目視確認。␟https://www.toyama-kenshin.co.jp/tk_renewal/wp-content/uploads/2026/11/08-049ウインターCP-チラシ-通達用）.pdf",
    "富山県信用組合␟初めてお取引された方限定定期預金（ウインターキャンペーン2026）␟2026-11-24␟2027-01-29␟1年␟年1.2％␟税引前年率。PDF下段の別商品。募集総額20億円はこの限定商品にのみ適用し、HOPEの総額へ転記しない。6か月2.40％・1年1.20％の交点を目視確認。␟https://www.toyama-kenshin.co.jp/tk_renewal/wp-content/uploads/2026/11/08-049ウインターCP-チラシ-通達用）.pdf",
    "長野県労働金庫␟金利上乗せ定期預金キャンペーン2026␟2026-10-19␟2027-01-29␟1年␟店頭表示金利＋年0.3％␟税引前年率。店頭表示金利＋年0.3％。商品概要1頁の預入期間1年・3年、店頭金利＋0.3％、終了1/29を照合。3年スーパーは複利、大口は単利。11/24公式ページの例示合計0.8/1.05％とも照合。␟https://www.nagano-rokin.co.jp/pdf/campaign/kinri202610.pdf",
    "長野県労働金庫␟金利上乗せ定期預金キャンペーン2026␟2026-10-19␟2027-01-29␟3年␟店頭表示金利＋年0.3％␟税引前年率。店頭表示金利＋年0.3％。商品概要1頁の預入期間1年・3年、店頭金利＋0.3％、終了1/29を照合。3年スーパーは複利、大口は単利。11/24公式ページの例示合計0.8/1.05％とも照合。␟https://www.nagano-rokin.co.jp/pdf/campaign/kinri202610.pdf",
    "大垣共立銀行␟2026冬の定期預金キャンペーン␟2026-11-09␟2027-02-26␟6か月␟店頭表示金利＋年1.175％␟税引前年率。新規預入プラン・窓口。店頭表示金利＋年1.175％。原本2頁で金額・対象資金・チャネルを照合。例示金利は11/6基準金利に上乗せしたもの、実際は預入時基準金利による。OKBステージ金利優遇併用可だが不明な追加幅を推計しない。␟https://www.okb.co.jp/assets/pdf/personal/campaign/pam_winter-teiki2026.pdf",
    "大垣共立銀行␟2026冬の定期預金キャンペーン␟2026-11-09␟2027-02-26␟1年␟店頭表示金利＋年0.525％␟税引前年率。通常プラン・窓口またはATM。店頭表示金利＋年0.525％。原本2頁で金額・対象資金・チャネルを照合。例示金利は11/6基準金利に上乗せしたもの、実際は預入時基準金利による。OKBステージ金利優遇併用可だが不明な追加幅を推計しない。␟https://www.okb.co.jp/assets/pdf/personal/campaign/pam_winter-teiki2026.pdf",
    "大垣共立銀行␟2026冬の定期預金キャンペーン␟2026-11-09␟2027-02-26␟1年␟店頭表示金利＋年0.525％␟税引前年率。通常プラン・スーパーOKダイレクト。店頭表示金利＋年0.525％。原本2頁で金額・対象資金・チャネルを照合。例示金利は11/6基準金利に上乗せしたもの、実際は預入時基準金利による。OKBステージ金利優遇併用可だが不明な追加幅を推計しない。␟https://www.okb.co.jp/assets/pdf/personal/campaign/pam_winter-teiki2026.pdf",
    "大垣共立銀行␟2026冬の定期預金キャンペーン␟2026-11-09␟2027-02-26␟1年␟店頭表示金利＋年0.625％␟税引前年率。通常プラン・OKBアプリ。店頭表示金利＋年0.625％。原本2頁で金額・対象資金・チャネルを照合。例示金利は11/6基準金利に上乗せしたもの、実際は預入時基準金利による。OKBステージ金利優遇併用可だが不明な追加幅を推計しない。␟https://www.okb.co.jp/assets/pdf/personal/campaign/pam_winter-teiki2026.pdf",
    "JA鶴岡␟JA鶴岡ウィンターキャンペーン2026（ATM）␟2026-11-01␟2026-12-28␟1年␟店頭表示金利＋年0.3％＝年0.9％（2026-11-28照合）␟税引前年率。店頭表示金利＋年0.3％。公式の商品概要に記載された店頭表示金利への上乗せ式を保存。現在の店頭金利を確定できない年限は絶対金利を推測しない。␟https://ja-tsuruoka.or.jp/cms/wp-content/uploads/2026/10/ae55efc6d63b622d95834ee39ca2deb6.pdf",
    "JA鶴岡␟JA鶴岡ウィンターキャンペーン2026（ATM）␟2026-11-01␟2026-12-28␟2年␟店頭表示金利＋年0.3％＝年0.925％（2026-11-28照合）␟税引前年率。店頭表示金利＋年0.3％。公式の商品概要に記載された店頭表示金利への上乗せ式を保存。現在の店頭金利を確定できない年限は絶対金利を推測しない。␟https://ja-tsuruoka.or.jp/cms/wp-content/uploads/2026/10/ae55efc6d63b622d95834ee39ca2deb6.pdf",
    "JA鶴岡␟JA鶴岡ウィンターキャンペーン2026（個人ネットバンク）␟2026-11-01␟2026-12-28␟1年␟店頭表示金利＋年0.4％＝年1％（2026-11-28照合）␟税引前年率。店頭表示金利＋年0.4％。公式の商品概要に記載された店頭表示金利への上乗せ式を保存。現在の店頭金利を確定できない年限は絶対金利を推測しない。␟https://ja-tsuruoka.or.jp/cms/wp-content/uploads/2026/10/2dab41d11c74ad47ba6381e3e4240db5.pdf",
    "JA鶴岡␟JA鶴岡ウィンターキャンペーン2026（個人ネットバンク）␟2026-11-01␟2026-12-28␟2年␟店頭表示金利＋年0.4％＝年1.025％（2026-11-28照合）␟税引前年率。店頭表示金利＋年0.4％。公式の商品概要に記載された店頭表示金利への上乗せ式を保存。現在の店頭金利を確定できない年限は絶対金利を推測しない。␟https://ja-tsuruoka.or.jp/cms/wp-content/uploads/2026/10/2dab41d11c74ad47ba6381e3e4240db5.pdf",
    "東北銀行␟うん【運】がつながる定期預金キャンペーン␟2026-12-01␟2027-04-09␟2年␟年1.2％␟税引前年率。当行流動性預金からの振替。連動優遇なし。公式PDF2ページの全体と金利表を画像照合。税引前年率。金額・資金区分・連動優遇の4×2条件を別行化。1年後と満期日に利払。␟https://www.tohoku-bank.co.jp/showimage/pdf?fileNo=2010",
    "東北銀行␟うん【運】がつながる定期預金キャンペーン␟2026-12-01␟2027-04-09␟2年␟年1.25％␟税引前年率。当行流動性預金からの振替。預入時に第32回または第33回「運だめし」を保有し連動優遇＋年0.05％。公式PDF2ページの全体と金利表を画像照合。税引前年率。金額・資金区分・連動優遇の4×2条件を別行化。1年後と満期日に利払。␟https://www.tohoku-bank.co.jp/showimage/pdf?fileNo=2010",
    "東北銀行␟うん【運】がつながる定期預金キャンペーン␟2026-12-01␟2027-04-09␟2年␟年1.25％␟税引前年率。当行ではじめて口座開設・他金融機関からの預け替え資金。連動優遇なし。公式PDF2ページの全体と金利表を画像照合。税引前年率。金額・資金区分・連動優遇の4×2条件を別行化。1年後と満期日に利払。␟https://www.tohoku-bank.co.jp/showimage/pdf?fileNo=2010",
    "東北銀行␟うん【運】がつながる定期預金キャンペーン␟2026-12-01␟2027-04-09␟2年␟年1.3％␟税引前年率。当行ではじめて口座開設・他金融機関からの預け替え資金。預入時に第32回または第33回「運だめし」を保有し連動優遇＋年0.05％。公式PDF2ページの全体と金利表を画像照合。税引前年率。金額・資金区分・連動優遇の4×2条件を別行化。1年後と満期日に利払。␟https://www.tohoku-bank.co.jp/showimage/pdf?fileNo=2010",
    "東北銀行␟うん【運】がつながる定期預金キャンペーン␟2026-12-01␟2027-04-09␟2年␟年1.3％␟税引前年率。当行流動性預金からの振替。連動優遇なし。公式PDF2ページの全体と金利表を画像照合。税引前年率。金額・資金区分・連動優遇の4×2条件を別行化。1年後と満期日に利払。␟https://www.tohoku-bank.co.jp/showimage/pdf?fileNo=2010",
    "東北銀行␟うん【運】がつながる定期預金キャンペーン␟2026-12-01␟2027-04-09␟2年␟年1.35％␟税引前年率。当行流動性預金からの振替。預入時に第32回または第33回「運だめし」を保有し連動優遇＋年0.05％。公式PDF2ページの全体と金利表を画像照合。税引前年率。金額・資金区分・連動優遇の4×2条件を別行化。1年後と満期日に利払。␟https://www.tohoku-bank.co.jp/showimage/pdf?fileNo=2010",
    "東北銀行␟うん【運】がつながる定期預金キャンペーン␟2026-12-01␟2027-04-09␟2年␟年1.35％␟税引前年率。当行ではじめて口座開設・他金融機関からの預け替え資金。連動優遇なし。公式PDF2ページの全体と金利表を画像照合。税引前年率。金額・資金区分・連動優遇の4×2条件を別行化。1年後と満期日に利払。␟https://www.tohoku-bank.co.jp/showimage/pdf?fileNo=2010",
    "東北銀行␟うん【運】がつながる定期預金キャンペーン␟2026-12-01␟2027-04-09␟2年␟年1.4％␟税引前年率。当行ではじめて口座開設・他金融機関からの預け替え資金。預入時に第32回または第33回「運だめし」を保有し連動優遇＋年0.05％。公式PDF2ページの全体と金利表を画像照合。税引前年率。金額・資金区分・連動優遇の4×2条件を別行化。1年後と満期日に利払。␟https://www.tohoku-bank.co.jp/showimage/pdf?fileNo=2010",
    "十六銀行␟冬の定期預金キャンペーン2026␟2026-12-01␟2027-01-29␟1年␟年1.2％␟税引前年率。窓口コース。新たな資金。公式裏面画像の表を視認し列対応を確認。窓口の新規資金は開始日以降の他金融機関振込・現金・給与賞与等。既存預金や十六FG商品の解約償還資金は対象外。アプリATM欄には窓口コースの50万円下限・500万円上限を転記しない。各コース200億円。␟https://www.juroku.co.jp/campaign/files/teiki_winter_2612_ura.webp",
    "あおぞら銀行␟あおぞら銀行 BANK The 定期␟2026-06-19␟␟1年␟1.20％␟␟https://www.aozorabank.co.jp/bank/products/net/",
    "あおぞら銀行␟あおぞら銀行 BANK The 定期␟2026-06-19␟␟2年␟1.30％␟␟https://www.aozorabank.co.jp/bank/products/net/",
    "あおぞら銀行␟あおぞら銀行 BANK The 定期␟2026-06-19␟␟3年␟1.40％␟␟https://www.aozorabank.co.jp/bank/products/net/",
    "あおぞら銀行␟あおぞら銀行 BANK The 定期␟2026-06-19␟␟5年␟1.50％␟␟https://www.aozorabank.co.jp/bank/products/net/",
    "あおぞら銀行␟あおぞら銀行 BANK The 定期␟2026-06-19␟␟6か月␟1.00％␟␟https://www.aozorabank.co.jp/bank/products/net/"
  ]
};
let TODAY_ISO = localIso(new Date());
const DATE_ISSUE_PAGE_SIZE = 50;
const ANALYTICS_TERMS = [
  { key: "6m", label: "6か月", months: 6 },
  { key: "1y", label: "1年", months: 12 },
  { key: "3y", label: "3年", months: 36 },
  { key: "5y", label: "5年", months: 60 }
];
const ORDINARY_PRODUCT_TYPES = new Set(["普通預金", "普通貯金"]);
const HEATMAP_TERMS = [
  ...ANALYTICS_TERMS.filter((term) => ["1y", "3y", "5y"].includes(term.key)),
  { key: "ordinary", label: "普通預金", months: null }
];
const PREFECTURE_CODE_NAMES = Object.fromEntries(PREFECTURE_ORDER.map((name, index) => [String(index + 1), name]));
const HEATMAP_COLORS = [
  "#2166ac", "#4393c3", "#6ca6d0", "#9aafd4", "#b6a5ce",
  "#cd91b6", "#df7e91", "#d6604d", "#b2182b"
];
const HEATMAP_NO_DATA_COLOR = "#e5e9ef";

const state = {
  metadata: {},
  records: [],
  baseRateHistory: [],
  filtered: [],
  sortKey: "campaign_start_date",
  sortDir: "desc",
  tablePage: 1,
  tablePageSize: 50,
  ganttPage: 1,
  ganttPageSize: 20,
  dateIssuePage: 1,
  focusKey: null,
  debounceTimer: null,
  quickDateRange: null,
  quickDateLabel: "",
  analyticsTimer: null,
  heatmapTimer: null,
  activeView: "timeline",
  analyticsRendered: false,
  heatmapRendered: false,
  heatmapTermKey: "1y",
  heatmapSelectedPrefecture: "",
  heatmapData: null,
  timelineExactTermKey: "",
  latestOnly: false
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));
const text = (value) => value == null ? "" : String(value);
const esc = (value) => text(value).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = (n) => new Intl.NumberFormat("ja-JP").format(n || 0);
function localIso(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
const parseIso = (s) => /^\d{4}-\d{2}-\d{2}$/.test(text(s)) ? new Date(`${s}T00:00:00`) : null;
// All deposit tables use the existing delegated institution-profile navigation.
function institutionProfileLink(name) {
  const label = String(name ?? '').trim();
  return label ? `<button type="button" class="institution-table-link institution-detail-trigger" data-institution="${esc(label)}" title="${esc(label)}の詳細・金利履歴を開く">${esc(label)}</button>` : '—';
}
const dayMs = 86400000;
const campaignKey = (r) => `${text(r.institution_name)}\u241f${text(r.campaign_name)}`;
const groupKey = (r) => [r.institution_name, r.campaign_name, r.campaign_start_date, r.campaign_end_date, r.product_type, r.status].map(text).join("\u241f");
const statusClass = (status) => ({"開催中":"status-active","開催予定":"status-scheduled","終了済み":"status-ended","過去履歴":"status-ended","要確認":"status-review"}[status] || "status-review");
function effectiveStatus(record) {
  if (record.history_only === true && record.preserve_historical_analytics === true && record.status === "終了済み") return "終了済み";
  if (record.history_only === true || record.record_classification === "HISTORICAL_ARCHIVE") return "過去履歴";
  const rawStatus = text(record.status) || "要確認";
  const sourceStatus = ({ active: "開催中", "実施中": "開催中" })[rawStatus] || rawStatus;
  const start = parseIso(text(record.campaign_start_date));
  const end = parseIso(record.campaign_end_date == null ? "" : text(record.campaign_end_date));
  const today = parseIso(TODAY_ISO);
  if (!today || (start && end && end < start)) return sourceStatus;
  // 終了済みは募集額到達などによる早期終了もあるため、日付だけで再開しない。
  if (sourceStatus === "終了済み") return sourceStatus;
  if (end && end < today) return "終了済み";
  if (start && start > today) return "開催予定";
  // 開催予定は開始日を迎えたら自動的に開催中へ進める。
  if (sourceStatus === "開催予定" && start && start <= today && (!end || end >= today)) return "開催中";
  return sourceStatus;
}
const isCompactViewport = () => window.matchMedia("(max-width: 760px)").matches;


function viewFromHash() {
  if (window.location.hash === "#rate-analytics") return "analytics";
  if (window.location.hash === "#prefecture-heatmap") return "heatmap";
  return "timeline";
}
function renderTimelineView() {
  renderStats();
  renderGantt();
  renderTable();
  renderDateIssues();
}
function setActiveView(view, options = {}) {
  const { updateHash = true, focus = false, scroll = false, render = true } = options;
  const nextView = ["timeline", "analytics", "heatmap"].includes(view) ? view : "timeline";
  state.activeView = nextView;

  $$(".workspace-tab").forEach((tab) => {
    const active = tab.dataset.view === nextView;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", active ? "true" : "false");
    tab.tabIndex = active ? 0 : -1;
    if (active && focus) tab.focus({ preventScroll: true });
  });

  const panelByView = {
    timeline: $("#timelineTabPanel"),
    analytics: $("#analyticsTabPanel"),
    heatmap: $("#heatmapTabPanel")
  };
  Object.entries(panelByView).forEach(([key, panel]) => { if (panel) panel.hidden = key !== nextView; });
  hideTooltip();

  if (updateHash) {
    const hash = nextView === "analytics" ? "#rate-analytics" : nextView === "heatmap" ? "#prefecture-heatmap" : "#timeline";
    history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
  }

  if (render) {
    if (nextView === "analytics") {
      if (!state.analyticsRendered) renderRateAnalytics();
    } else if (nextView === "heatmap") {
      if (!state.heatmapRendered) renderPrefectureHeatmap();
    } else {
      renderTimelineView();
    }
  }

  if (scroll) {
    window.requestAnimationFrame(() => {
      $("#workspaceTabsShell")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }
}
function handleWorkspaceTabKeydown(event) {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const tabs = $$(".workspace-tab");
  if (!tabs.length) return;
  let index = tabs.indexOf(event.currentTarget);
  if (event.key === "ArrowLeft") index = (index - 1 + tabs.length) % tabs.length;
  if (event.key === "ArrowRight") index = (index + 1) % tabs.length;
  if (event.key === "Home") index = 0;
  if (event.key === "End") index = tabs.length - 1;
  const target = tabs[index];
  setActiveView(target.dataset.view, { focus: true, scroll: false });
}

const toIso = (date) => date instanceof Date && !Number.isNaN(date.getTime())
  ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
  : "";

function addMonthsClamped(date, months) {
  const source = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const targetMonth = source.getMonth() + months;
  const targetYear = source.getFullYear() + Math.floor(targetMonth / 12);
  const normalizedMonth = ((targetMonth % 12) + 12) % 12;
  const lastDay = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  return new Date(targetYear, normalizedMonth, Math.min(source.getDate(), lastDay));
}
function addDuration(date, duration) {
  let result = addMonthsClamped(date, duration.months || 0);
  if (duration.days) result = new Date(result.getFullYear(), result.getMonth(), result.getDate() + duration.days);
  return result;
}
function durationFromToken(token, fallbackUnit = "") {
  const cleaned = text(token).replace(/(以上|以内|未満|以下)$/g, "");
  const match = cleaned.match(/^(\d+)(年|か月|日間?|週間?|週)?$/);
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = match[2] || fallbackUnit;
  if (!unit || !Number.isFinite(amount)) return null;
  if (unit === "年") return { months: amount * 12, days: 0, label: `${amount}年` };
  if (unit === "か月") return { months: amount, days: 0, label: `${amount}か月` };
  if (unit.startsWith("週")) return { months: 0, days: amount * 7, label: `${amount}週間` };
  if (unit.startsWith("日")) return { months: 0, days: amount, label: `${amount}日` };
  return null;
}
function parseTermDurations(term) {
  const raw = text(term).trim();
  if (!raw) return null;
  const value = raw
    .replace(/[ヶヵカ]月/g, "か月")
    .replace(/[～〜]/g, "~")
    .replace(/[－–—]/g, "-")
    .replace(/\s+/g, "");

  let match = value.match(/^(\d+)年(?:積金|\d+回)?$/);
  if (match) return { kind: "exact", durations: [{ months: Number(match[1]) * 12, days: 0, label: `${match[1]}年` }], note: "年限表記から推定" };
  match = value.match(/^(\d+)か月$/);
  if (match) return { kind: "exact", durations: [{ months: Number(match[1]), days: 0, label: `${match[1]}か月` }], note: "年限表記から推定" };
  match = value.match(/^(\d+)(?:日|日間)$/);
  if (match) return { kind: "exact", durations: [{ months: 0, days: Number(match[1]), label: `${match[1]}日` }], note: "期間表記から推定" };
  match = value.match(/^(\d+)(?:週間|週)$/);
  if (match) return { kind: "exact", durations: [{ months: 0, days: Number(match[1]) * 7, label: `${match[1]}週間` }], note: "期間表記から推定" };

  const listParts = value.split(/[、,・]/);
  if (listParts.length > 1) {
    const commonUnit = (value.match(/(年|か月|日間?|週間?|週)/) || [])[1] || "";
    const parsedList = listParts.map((part) => durationFromToken(part, commonUnit));
    if (parsedList.every(Boolean)) return { kind: "list", durations: parsedList, note: "複数年限表記から推定" };
  }

  match = value.match(/^(\d+)(年|か月)以上(\d+)(年|か月)以内$/);
  if (match) {
    const min = durationFromToken(`${match[1]}${match[2]}`);
    const max = durationFromToken(`${match[3]}${match[4]}`);
    return min && max ? { kind: "range", min, max, note: "年限範囲から推定" } : null;
  }

  const separator = value.includes("~") ? "~" : value.includes("-") ? "-" : "";
  if (separator) {
    const parts = value.split(separator);
    if (parts.length === 2) {
      const leftUnit = (parts[0].match(/(年|か月|日間?|週間?|週)/) || [])[1] || "";
      const rightUnit = (parts[1].match(/(年|か月|日間?|週間?|週)/) || [])[1] || "";
      const min = durationFromToken(parts[0], leftUnit || rightUnit);
      const max = durationFromToken(parts[1], rightUnit || leftUnit);
      if (min && max) return { kind: "range", min, max, note: "年限範囲から推定" };
    }
  }
  return null;
}
function yearRange(start, end) {
  if (!start || !end) return [];
  const first = Math.min(start.getFullYear(), end.getFullYear());
  const last = Math.max(start.getFullYear(), end.getFullYear());
  const years = [];
  for (let year = first; year <= last; year++) years.push(year);
  return years;
}
function estimateMaturity(record) {
  const campaignStart = parseIso(record.campaign_start_date);
  const parsed = parseTermDurations(record.term);
  if (!campaignStart || !parsed) return {
    start: "", end: "", period: "", note: !campaignStart ? "開始日不明のため推定不可" : "年限を機械判定できないため推定不可", years: []
  };
  const parsedEnd = parseIso(record.campaign_end_date);
  const validCampaignEnd = parsedEnd && parsedEnd >= campaignStart ? parsedEnd : campaignStart;
  const extraNotes = [];
  if (!parsedEnd) extraNotes.push("終了日未設定のため開始日基準");
  else if (parsedEnd < campaignStart) extraNotes.push("終了日不整合のため開始日基準");

  let windows = [];
  if (parsed.kind === "range") {
    windows = [{ start: addDuration(campaignStart, parsed.min), end: addDuration(validCampaignEnd, parsed.max) }];
  } else {
    windows = parsed.durations.map((duration) => ({
      start: addDuration(campaignStart, duration),
      end: addDuration(validCampaignEnd, duration)
    }));
  }
  const starts = windows.map((w) => w.start).filter(Boolean);
  const ends = windows.map((w) => w.end).filter(Boolean);
  const earliest = new Date(Math.min(...starts.map(Number)));
  const latest = new Date(Math.max(...ends.map(Number)));
  const years = [...new Set(windows.flatMap((w) => yearRange(w.start, w.end)))].sort((a,b) => a-b);
  const startIso = toIso(earliest);
  const endIso = toIso(latest);
  const period = startIso === endIso ? startIso : `${startIso} ～ ${endIso}`;
  return { start: startIso, end: endIso, period, note: [parsed.note, ...extraNotes].join("／"), years };
}


function classifyAnalyticsTerm(term) {
  const parsed = parseTermDurations(term);
  if (!parsed || parsed.kind !== "exact" || parsed.durations.length !== 1) return "";
  const duration = parsed.durations[0];
  if (duration.days || !duration.months) return "";
  const matched = ANALYTICS_TERMS.find((item) => item.months === duration.months);
  return matched ? matched.key : "";
}
function parseComparableInterestRate(rateText) {
  const original = text(rateText).trim();
  if (!original) return { value: null, reason: "金利記載なし", source: "" };
  const normalized = original
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
    .replace(/．/g, ".")
    .replace(/，/g, ",")
    .replace(/％/g, "%")
    .replace(/＋/g, "+")
    .replace(/×/g, "x")
    .replace(/＝/g, "=");
  const formulaLike = /店頭金利|上乗せ|加算|プラス|\+|\bx\s*\d|倍/.test(normalized);
  const percentRegex = /([0-9]+(?:\.[0-9]+)?)\s*%/g;
  if (formulaLike) {
    const equalIndex = normalized.lastIndexOf("=");
    if (equalIndex >= 0) {
      const resolved = normalized.slice(equalIndex + 1);
      const matches = [...resolved.matchAll(percentRegex)];
      if (matches.length) {
        const value = Number(matches[matches.length - 1][1]);
        if (Number.isFinite(value)) return { value, reason: "", source: `${value}%（算式の明示結果）` };
      }
    }
    return { value: null, reason: "店頭金利への上乗せ・倍率式で絶対金利不明", source: "" };
  }
  const first = percentRegex.exec(normalized);
  if (!first) return { value: null, reason: "年率％を数値化できない", source: "" };
  const value = Number(first[1]);
  if (!Number.isFinite(value)) return { value: null, reason: "金利数値が不正", source: "" };
  return { value, reason: "", source: `${value}%` };
}
function campaignRateComparisonDate(record) {
  return [record.campaign_start_date, record.rate_effective_from, record.rate_confirmed_from].filter(value => /^\d{4}-\d{2}-\d{2}$/.test(value || "")).sort().at(-1) || "";
}
function recordOverlapsPeriod(record, fromIso, toIso) {
  const start = parseIso(campaignRateComparisonDate(record));
  if (!start) return false;
  const rawEnd = parseIso(record.campaign_end_date);
  if (rawEnd && rawEnd < start) return false;
  const from = parseIso(fromIso);
  const to = parseIso(toIso);
  if (from && to && to < from) return false;
  if (to && start > to) return false;
  if (from && rawEnd && rawEnd < from) return false;
  return true;
}
function formatRate(value) {
  if (!Number.isFinite(value)) return "—";
  return `${value.toFixed(3).replace(/0+$/, "").replace(/\.$/, "")}％`;
}
function selectedRateValue(record, basis) {
  const preferred = basis === "standard" ? record._standardComparableRate : record._maximumComparableRate;
  return Number.isFinite(preferred) ? preferred : basis === "standard" && Object.prototype.hasOwnProperty.call(record,"_standardComparableRate") ? null : record._comparableRate;
}
function analyticsRateValue(record) {
  return selectedRateValue(record, $("#analyticsRateBasis")?.value || "maximum");
}
function heatmapRateValue(record) {
  return selectedRateValue(record, $("#heatmapRateBasis")?.value || "maximum");
}
function analyticsDefaultDates() {
  const year = Number(TODAY_ISO.slice(0, 4));
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}
function resetAnalyticsControls(render = true) {
  const defaults = analyticsDefaultDates();
  $("#analyticsDateFrom").value = defaults.from;
  $("#analyticsDateTo").value = defaults.to;
  setSelectedValues("#analyticsRegionFilter", []);
  updateAnalyticsPrefectureOptions([]);
  const products = uniqueSorted("product_type");
  setSelectedValues("#analyticsProductFilter", products.includes("定期預金") ? ["定期預金"] : products.slice(0, 1));
  $("#analyticsDisplayMode").value = "all";
  $("#analyticsRateBasis").value = "maximum";
  if (render && state.activeView === "analytics") renderRateAnalytics();
  else state.analyticsRendered = false;
}
function updateAnalyticsPrefectureOptions(preferredValues = null) {
  const select = $("#analyticsPrefectureFilter");
  if (!select) return;
  const selectedRegions = new Set(selectedValues("#analyticsRegionFilter"));
  const previous = preferredValues === null ? selectedValues("#analyticsPrefectureFilter") : preferredValues;
  const available = [...new Set(state.records
    .filter((record) => !selectedRegions.size || selectedRegions.has(record.region))
    .map((record) => text(record.prefecture).trim())
    .filter(Boolean))]
    .sort(comparePrefectures);
  fillSelect("#analyticsPrefectureFilter", available);
  const availableSet = new Set(available);
  setSelectedValues("#analyticsPrefectureFilter", previous.filter((value) => availableSet.has(value)));
}
function scheduleAnalytics() {
  state.analyticsRendered = false;
  window.clearTimeout(state.analyticsTimer);
  if (state.activeView !== "analytics") return;
  state.analyticsTimer = window.setTimeout(renderRateAnalytics, 160);
}
function buildProductAnalytics(productType, records) {
  const byTerm = new Map(ANALYTICS_TERMS.map((term) => [term.key, new Map()]));
  records.forEach((record) => {
    const selectedRate = analyticsRateValue(record);
    if (record.product_type !== productType || !record._analyticsTermKey || !Number.isFinite(selectedRate)) return;
    const institutionMap = byTerm.get(record._analyticsTermKey);
    const existing = institutionMap.get(record.institution_name);
    const candidate = {
      rate: selectedRate,
      record,
      sourceCount: existing ? existing.sourceCount + 1 : 1
    };
    if (!existing || candidate.rate > existing.rate || (candidate.rate === existing.rate && record.campaign_start_date > existing.record.campaign_start_date)) {
      candidate.sourceCount = existing ? existing.sourceCount + 1 : 1;
      institutionMap.set(record.institution_name, candidate);
    } else {
      existing.sourceCount += 1;
    }
  });

  const stats = {};
  const topRanks = {};
  const topUnion = new Map();
  const allUnion = new Map();
  ANALYTICS_TERMS.forEach((term) => {
    const entries = [...byTerm.get(term.key).entries()].map(([institution, data]) => ({ institution, ...data }));
    entries.sort((a, b) => b.rate - a.rate || a.institution.localeCompare(b.institution, "ja"));
    const maximum = entries.length ? entries[0].rate : null;
    const maximumInstitutions = entries.length
      ? entries.filter((item) => item.rate === maximum).map((item) => item.institution)
      : [];
    stats[term.key] = {
      count: entries.length,
      maximum,
      maximumInstitutions,
      average: entries.length ? entries.reduce((sum, item) => sum + item.rate, 0) / entries.length : null
    };
    let previousRate = null;
    let previousRank = 0;
    topRanks[term.key] = new Map(entries.map((item, index) => {
      const rank = previousRate !== null && Math.abs(item.rate - previousRate) < 1e-12 ? previousRank : index + 1;
      previousRate = item.rate;
      previousRank = rank;
      return [item.institution, rank];
    }));
    entries.forEach((item) => {
      if (!allUnion.has(item.institution)) allUnion.set(item.institution, { maxRate: item.rate, coverage: 1 });
      else {
        const current = allUnion.get(item.institution);
        current.maxRate = Math.max(current.maxRate, item.rate);
        current.coverage += 1;
      }
    });
    entries.slice(0, 5).forEach((item, index) => {
      if (!topUnion.has(item.institution)) topUnion.set(item.institution, { bestRank: index + 1, maxRate: item.rate });
      else {
        const current = topUnion.get(item.institution);
        current.bestRank = Math.min(current.bestRank, index + 1);
        current.maxRate = Math.max(current.maxRate, item.rate);
      }
    });
  });
  const topInstitutions = [...topUnion.entries()]
    .sort((a, b) => a[1].bestRank - b[1].bestRank || b[1].maxRate - a[1].maxRate || a[0].localeCompare(b[0], "ja"))
    .map(([institution]) => institution);
  const allInstitutions = [...allUnion.entries()]
    .sort((a, b) => b[1].maxRate - a[1].maxRate || b[1].coverage - a[1].coverage || a[0].localeCompare(b[0], "ja"))
    .map(([institution]) => institution);
  return { productType, byTerm, stats, topRanks, topInstitutions, allInstitutions };
}
function analyticsCellHtml(analytics, institution, term) {
  const entry = analytics.byTerm.get(term.key).get(institution);
  if (!entry) return '<td class="matrix-empty">—</td>';
  const rank = analytics.topRanks[term.key].get(institution);
  const r = entry.record;
  const title = `${r.campaign_name} / ${r.campaign_start_date || "開始日不明"}～${r.campaign_end_date || "終了日未設定"} / ${r.interest_rate}${r.rate_condition ? ` / ${r.rate_condition}` : ""}`;
  return `<td class="matrix-rate-cell ${rank ? `top-rank rank-${rank}` : ""}" title="${esc(title)}"><span class="matrix-rate">${esc(formatRate(entry.rate))}</span>${rank ? `<span class="rank-badge">${rank}位</span>` : ""}</td>`;
}
function productAnalyticsHtml(analytics, displayMode = "all") {
  if (ORDINARY_PRODUCT_TYPES.has(analytics.productType)) return "";
  const showAll = displayMode === "all";
  const institutions = showAll ? analytics.allInstitutions : analytics.topInstitutions;
  const averageCards = ANALYTICS_TERMS.map((term) => {
    const stat = analytics.stats[term.key];
    const maximumInstitutions = stat.maximumInstitutions.length
      ? stat.maximumInstitutions.slice(0, 2).join("・") + (stat.maximumInstitutions.length > 2 ? `ほか${fmt(stat.maximumInstitutions.length - 2)}先` : "")
      : "比較可能データなし";
    return `<article class="average-card">
      <div class="average-term">${esc(term.label)}</div>
      <div class="maximum-block">
        <div class="rate-label">最高</div>
        <div class="maximum-rate">${esc(formatRate(stat.maximum))}</div>
        <div class="maximum-institution" title="${esc(stat.maximumInstitutions.join("・"))}">${esc(maximumInstitutions)}</div>
      </div>
      <div class="average-divider"></div>
      <div class="average-block">
        <div class="rate-label">平均</div>
        <div class="average-rate">${esc(formatRate(stat.average))}</div>
        <div class="average-count">${fmt(stat.count)}金融機関</div>
      </div>
    </article>`;
  }).join("");
  const body = institutions.length
    ? institutions.map((institution) => `<tr><th scope="row">${institutionProfileLink(institution)}</th>${ANALYTICS_TERMS.map((term) => analyticsCellHtml(analytics, institution, term)).join("")}</tr>`).join("")
    : `<tr><td colspan="5" class="table-empty">比較可能データがありません。</td></tr>`;
  const modeLabel = showAll
    ? `全${fmt(institutions.length)}金融機関を表示（行内最高金利順）`
    : "各列の上位5を表示";
  return `<section class="product-analytics">
    <div class="product-analytics-heading"><h3>${esc(analytics.productType)}</h3><span class="muted">${esc(modeLabel)}</span></div>
    <div class="average-grid">${averageCards}</div>
    <p class="mobile-scroll-hint matrix-inline-hint">横にスワイプして6か月・1年・3年・5年を比較できます。金融機関名は左端に固定されます。</p><div class="matrix-scroll ${showAll ? "all-institutions" : ""}"><table class="ranking-matrix"><thead><tr><th>金融機関</th>${ANALYTICS_TERMS.map((term) => `<th>${esc(term.label)}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div>
  </section>`;
}
function renderRateAnalytics() {
  state.analyticsRendered = true;
  const from = $("#analyticsDateFrom").value;
  const to = $("#analyticsDateTo").value;
  if (from && to && to < from) {
    $("#analyticsSummary").textContent = "期間指定を確認してください";
    $("#analyticsResults").innerHTML = '<div class="analytics-empty">対象期間の終了日は開始日以後にしてください。</div>';
    return;
  }
  const selectedRegions = new Set(selectedValues("#analyticsRegionFilter"));
  const selectedPrefectures = new Set(selectedValues("#analyticsPrefectureFilter"));
  const selectedProducts = selectedValues("#analyticsProductFilter");
  const productTypes = selectedProducts.length ? selectedProducts : uniqueSorted("product_type");
  const periodRecords = state.records.filter((record) => {
    if (selectedRegions.size && !selectedRegions.has(record.region)) return false;
    if (selectedPrefectures.size && !selectedPrefectures.has(record.prefecture)) return false;
    if (!productTypes.includes(record.product_type)) return false;
    return recordOverlapsPeriod(record, from, to);
  });
  const comparable = periodRecords.filter((record) => record._analyticsTermKey && Number.isFinite(analyticsRateValue(record)));
  const noTerm = periodRecords.filter((record) => !record._analyticsTermKey).length;
  const noRate = periodRecords.filter((record) => record._analyticsTermKey && !Number.isFinite(analyticsRateValue(record))).length;
  const institutionCount = new Set(comparable.map((record) => record.institution_name).filter(Boolean)).size;
  const regionLabel = selectedRegions.size ? [...selectedRegions].join("・") : "全国";
  const prefectureLabel = selectedPrefectures.size ? [...selectedPrefectures].join("・") : "全都道府県";
  const periodLabel = `${from || "期間指定なし"} ～ ${to || "期間指定なし"}`;
  const displayMode = $("#analyticsDisplayMode").value === "all" ? "all" : "top5";
  const displayLabel = displayMode === "all" ? "全金融機関" : "上位5";
  const rateBasisLabel = $("#analyticsRateBasis").value === "standard" ? "標準金利" : "達成可能な最高金利";
  $("#analyticsSummary").textContent = `${regionLabel} / ${prefectureLabel} / ${periodLabel} / ${displayLabel} / ${rateBasisLabel} / 比較可能 ${fmt(comparable.length)}明細`;
  const ordinarySelected = productTypes.some((productType) => ORDINARY_PRODUCT_TYPES.has(productType));
  const sections = productTypes
    .map((productType) => buildProductAnalytics(productType, periodRecords))
    .map((analytics) => productAnalyticsHtml(analytics, displayMode))
    .join("");
  const ordinaryNotice = ordinarySelected ? '<div class="analytics-data-summary"><strong>普通預金は通常金利履歴で集計</strong><span>下段の「R1 金利比較マトリクス」に専用の普通預金ランキングを表示します。</span></div>' : "";
  $("#analyticsResults").innerHTML = `<div class="analytics-data-summary"><strong>${fmt(institutionCount)}金融機関・${fmt(comparable.length)}比較可能明細</strong><span>対象明細 ${fmt(periodRecords.length)}件</span><span>対象外年限 ${fmt(noTerm)}件</span><span>絶対金利を算出不可 ${fmt(noRate)}件</span></div>${ordinaryNotice}${sections || (ordinarySelected ? "" : '<div class="analytics-empty">条件に一致するデータがありません。</div>')}`;
}

function selectedHeatmapProduct() {
  return $("#heatmapProductFilter")?.value || "";
}
function heatmapTerm() {
  if (ORDINARY_PRODUCT_TYPES.has(selectedHeatmapProduct())) {
    return HEATMAP_TERMS.find((term) => term.key === "ordinary");
  }
  return HEATMAP_TERMS.find((term) => term.key === state.heatmapTermKey && term.key !== "ordinary") || HEATMAP_TERMS[0];
}
function syncHeatmapTermControls() {
  const selectedProduct = selectedHeatmapProduct();
  const ordinaryMode = ORDINARY_PRODUCT_TYPES.has(selectedProduct);
  const campaignMode = selectedProduct === "campaign";
  if (ordinaryMode) state.heatmapTermKey = "ordinary";
  else if (state.heatmapTermKey === "ordinary") state.heatmapTermKey = "1y";
  const legend = $("#heatmapTermLegend");
  if (legend) legend.textContent = ordinaryMode ? "預入期間・年限（普通預金は年限なし）" : "預入期間・年限";
  $$(".heatmap-term-button").forEach((button) => {
    const active = !ordinaryMode && button.dataset.heatmapTerm === state.heatmapTermKey;
    button.disabled = ordinaryMode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
  });
  $("#heatmapCampaignPeriod").hidden = !campaignMode;
}
function average(values) {
  const valid = values.filter(Number.isFinite);
  return valid.length ? valid.reduce((sum, value) => sum + value, 0) / valid.length : null;
}
function resetHeatmapControls(render = true) {
  state.heatmapTermKey = "1y";
  state.heatmapSelectedPrefecture = "";
  $$(".heatmap-term-button").forEach((button) => {
    const active = button.dataset.heatmapTerm === state.heatmapTermKey;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
  });
  const products = uniqueSorted("product_type");
  $("#heatmapProductFilter").value = products.includes("定期預金") ? "定期預金" : (products[0] || "");
  $("#heatmapRateBasis").value = "maximum";
  syncHeatmapTermControls();
  setSelectedValues("#heatmapInstitutionTypeFilter", institutionTypeOptions());
  setSelectedValues("#heatmapStatusFilter", state.records.some((record) => record.status === "開催中") ? ["開催中"] : []);
  $("#heatmapCampaignDateFrom").value = "";
  $("#heatmapCampaignDateTo").value = "";
  if (render && state.activeView === "heatmap") renderPrefectureHeatmap();
  else state.heatmapRendered = false;
}
function scheduleHeatmap() {
  state.heatmapRendered = false;
  window.clearTimeout(state.heatmapTimer);
  if (state.activeView !== "heatmap") return;
  state.heatmapTimer = window.setTimeout(renderPrefectureHeatmap, 160);
}
function renderJapanTileMap() {
  const svg = $("#japanHeatmap");
  if (!svg || svg.dataset.initialized === "true") return;
  svg.dataset.initialized = "true";
  svg.querySelectorAll(".boundary-line").forEach((line) => line.setAttribute("aria-hidden", "true"));

  const bindPrefectureInteraction = (element, prefecture) => {
    const select = () => {
      state.heatmapSelectedPrefecture = prefecture;
      renderHeatmapSelection();
    };
    element.addEventListener("mouseenter", (event) => showHeatmapTooltip(event, prefecture));
    element.addEventListener("mousemove", moveTooltip);
    element.addEventListener("mouseleave", hideTooltip);
    element.addEventListener("focus", (event) => showHeatmapTooltip(event, prefecture));
    element.addEventListener("blur", hideTooltip);
    element.addEventListener("click", select);
    element.addEventListener("keydown", (event) => {
      if (!["Enter", " "].includes(event.key)) return;
      event.preventDefault();
      select();
    });
  };

  svg.querySelectorAll(".prefecture").forEach((shape) => {
    const prefecture = PREFECTURE_CODE_NAMES[String(Number(shape.dataset.code))];
    if (!prefecture) return;
    shape.dataset.prefecture = prefecture;
    shape.classList.add("prefecture-shape");
    shape.setAttribute("role", "button");
    shape.setAttribute("tabindex", "0");
    shape.setAttribute("aria-label", prefecture);
    shape.removeAttribute("fill");
    shape.removeAttribute("stroke");
    shape.removeAttribute("stroke-width");
    bindPrefectureInteraction(shape, prefecture);
  });

}
function mapPointInRoot(svg, element, x, y) {
  const point = svg.createSVGPoint();
  point.x = x;
  point.y = y;
  const elementMatrix = element.getScreenCTM();
  const rootMatrix = svg.getScreenCTM();
  if (!elementMatrix || !rootMatrix) return null;
  return point.matrixTransform(elementMatrix).matrixTransform(rootMatrix.inverse());
}
function buildPrefectureMapLabels(svg) {
  // Preserve the national choropleth colors; names remain in hover and selection details.
  svg.querySelectorAll('.prefecture-label-layer, .prefecture-map-label').forEach(label => label.remove());
}

function uniqueHeatmapRecords(records) {
  const seen = new Set();
  return records.filter((record) => {
    const key = [record.institution_name, record.campaign_name, record.campaign_start_date, record.campaign_end_date,
      record.product_type, record.term, record.interest_rate, record.rate_condition, record.status].map(text).join("\u241f");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
function buildInstitutionRateGroups(records, rateSelector = heatmapRateValue) {
  const grouped = new Map();
  uniqueHeatmapRecords(records).forEach((record) => {
    const current = grouped.get(record.institution_name) || { institution: record.institution_name, rates: [], records: [] };
    current.rates.push(rateSelector(record));
    current.records.push(record);
    grouped.set(record.institution_name, current);
  });
  return [...grouped.values()].map((item) => ({
    ...item,
    averageRate: average(item.rates),
    maximumRate: item.rates.length ? Math.max(...item.rates) : null,
    minimumRate: item.rates.length ? Math.min(...item.rates) : null
  })).sort((a, b) => b.averageRate - a.averageRate || a.institution.localeCompare(b.institution, "ja"));
}
function ordinaryHistoryDate(value) {
  const normalized = text(value).trim().slice(0,10);
  return /^\d{4}-\d{2}-\d{2}$/.test(normalized) ? normalized : "";
}
function ordinaryHistorySmallBalanceScore(row) {
  const band = text(row.amount_band || row.product_label || row.rate_condition).replace(/[,，\s]/g, "");
  if (/100万円以下|100万円まで|百万円以下|百万円まで/.test(band)) return 0;
  if (/以下|まで|未満/.test(band)) return 1;
  if (/GENERAL_OR_UNSPECIFIED|一般|指定なし/.test(band)) return 2;
  return 3;
}
function ordinaryHeatmapRecords() {
  return window.DepositRateComparison.select(state.baseRateHistory, {family:"ordinary",basis:$("#heatmapRateBasis")?.value || "maximum",today:TODAY_ISO}).map(row => ({
    institution_name:row.institution_name,institution_type:row.institution_type_normalized || row.institution_type_raw,
    prefecture:row.prefecture,region:canonicalRegion(row.region,row.prefecture),product_type:"普通預金",
    campaign_name:row.product_label,campaign_start_date:baseRateSnapshotDate(row),campaign_end_date:row.published_valid_to || row.effective_to || "",term:"",
    interest_rate:`${row.rate_percent}％`,rate_condition:row.selected_condition_label,status:"開催中",_analyticsTermKey:null,
    _comparableRate:row._comparableRate,_standardComparableRate:row._standardComparableRate,_maximumComparableRate:row._maximumComparableRate,
    _ordinaryNationwideOnly:row.ranking_scope === "NATIONWIDE_ONLY" || row.prefecture_aggregation_eligible === "0",
    _ordinarySourceRow:row._comparisonMaximumRow || row,_ordinaryStandardSourceRow:row._comparisonStandardRow
  }));
}

function buildHeatmapData() {
  const selectedProduct = selectedHeatmapProduct();
  const products = new Set(selectedProduct ? [selectedProduct] : []);
  const institutionTypes = new Set(selectedValues("#heatmapInstitutionTypeFilter"));
  const statuses = new Set(selectedValues("#heatmapStatusFilter"));
  const term = heatmapTerm();
  const productFilterActive = products.size > 0;
  const typeFilterActive = institutionTypes.size > 0;
  const statusFilterActive = statuses.size > 0;
  const campaignFrom = $("#heatmapCampaignDateFrom")?.value || "";
  const campaignTo = $("#heatmapCampaignDateTo")?.value || "";
  const sourceRecords = term.key === "ordinary" ? ordinaryHeatmapRecords() : state.records;
  const termRecords = sourceRecords.filter((record) => {
    const matchesTerm = term.key === "ordinary"
      ? ORDINARY_PRODUCT_TYPES.has(record.product_type)
      : record._analyticsTermKey === term.key;
    if (!matchesTerm || !Number.isFinite(heatmapRateValue(record))) return false;
    if (productFilterActive && !products.has(record.product_type)) return false;
    if (statusFilterActive && !statuses.has(record.status)) return false;
    if (selectedProduct === "campaign" && !recordOverlapsPeriod(record, campaignFrom, campaignTo)) return false;
    return true;
  });
  const regionalRecords = termRecords.filter((record) => !/ネット銀行/.test(record.institution_type)
    && !record._ordinaryNationwideOnly
    && PREFECTURE_RANK.has(record.prefecture)
    && (!typeFilterActive || institutionTypes.has(record.institution_type)));
  const onlineRecords = termRecords.filter((record) => (/ネット銀行/.test(record.institution_type) || record._ordinaryNationwideOnly)
    && (!typeFilterActive || institutionTypes.has(record.institution_type)));
  const selectedTypeRankingRecords = termRecords.filter((record) => !typeFilterActive || institutionTypes.has(record.institution_type));
  const byPrefectureRecords = new Map(PREFECTURE_ORDER.map((prefecture) => [prefecture, []]));
  regionalRecords.forEach((record) => byPrefectureRecords.get(record.prefecture)?.push(record));
  const prefectures = new Map();
  byPrefectureRecords.forEach((records, prefecture) => {
    const institutions = buildInstitutionRateGroups(records);
    const institutionRates = institutions.map((item) => item.averageRate).filter(Number.isFinite);
    const rawRates = uniqueHeatmapRecords(records).map(heatmapRateValue).filter(Number.isFinite);
    prefectures.set(prefecture, {
      prefecture,
      averageRate: average(institutionRates),
      institutionCount: institutions.length,
      recordCount: records.length,
      comparableCount: rawRates.length,
      maximumRate: rawRates.length ? Math.max(...rawRates) : null,
      minimumRate: rawRates.length ? Math.min(...rawRates) : null,
      institutions,
      records
    });
  });
  const rankedPrefectures = [...prefectures.values()].filter((item) => Number.isFinite(item.averageRate))
    .sort((a, b) => heatmapScaleRate(b.averageRate) - heatmapScaleRate(a.averageRate) || comparePrefectures(a.prefecture, b.prefecture));
  const allRegionalInstitutions = buildInstitutionRateGroups(regionalRecords);
  const onlineInstitutions = buildInstitutionRateGroups(onlineRecords);
  const selectedTypeRankingInstitutions = buildInstitutionRateGroups(selectedTypeRankingRecords);
  return {
    term,
    products: [...products],
    institutionTypes: [...institutionTypes],
    statuses: [...statuses],
    regionalRecords,
    onlineRecords,
    prefectures,
    rankedPrefectures,
    regionalInstitutions: allRegionalInstitutions,
    onlineInstitutions,
    selectedTypeRankingRecords,
    selectedTypeRankingInstitutions,
    selectedTypeRankingAverage: average(selectedTypeRankingInstitutions.map((item) => item.averageRate)),
    nationalAverage: average(allRegionalInstitutions.map((item) => item.averageRate)),
    onlineAverage: average(onlineInstitutions.map((item) => item.averageRate))
  };
}
function heatmapScaleRate(value) {
  return Number.isFinite(value) ? Number(value.toFixed(6)) : null;
}
function heatmapColor(value, min, max) {
  if (!Number.isFinite(value)) return HEATMAP_NO_DATA_COLOR;
  value = heatmapScaleRate(value);
  min = heatmapScaleRate(min);
  max = heatmapScaleRate(max);
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return HEATMAP_COLORS[Math.floor(HEATMAP_COLORS.length / 2)];
  const ratio = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return HEATMAP_COLORS[Math.min(HEATMAP_COLORS.length - 1, Math.floor(ratio * HEATMAP_COLORS.length))];
}
function heatmapLabelColor(backgroundColor, hasData = true) {
  if (!hasData) return "#7f8b9b";
  const hex = text(backgroundColor).replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(hex)) return "#26384f";
  const channel = (offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
  return luminance < 0.34 ? "#ffffff" : "#26384f";
}
function renderHeatmapLegend(min, max) {
  const legend = $("#heatmapLegend");
  if (!legend) return;
  const swatches = HEATMAP_COLORS.map((color) => `<i style="background:${color}"></i>`).join("");
  legend.innerHTML = `<span class="heatmap-legend-end"><b>低い</b>${esc(formatRate(min))}</span><span class="heatmap-legend-swatches">${swatches}</span><span class="heatmap-legend-end"><b>高い</b>${esc(formatRate(max))}</span><span class="heatmap-no-data-key"><i style="background:${HEATMAP_NO_DATA_COLOR}"></i>データなし</span>`;
}
function summaryCardHtml(label, value, detail, className = "") {
  return `<article class="heatmap-summary-card ${className}"><div class="heatmap-summary-label">${esc(label)}</div><div class="heatmap-summary-value">${esc(value)}</div><div class="heatmap-summary-detail">${esc(detail)}</div></article>`;
}
function svgPrefectureLabel(prefecture) {
  return Array.from(document.querySelectorAll(".prefecture-map-label")).find((label) => label.dataset.prefecture === prefecture) || null;
}
function renderPrefectureHeatmap() {
  state.heatmapRendered = true;
  syncHeatmapTermControls();
  renderJapanTileMap();
  const mapSvg = $("#japanHeatmap");
  if (mapSvg && !mapSvg.querySelector(".prefecture-label-layer")) {
    window.requestAnimationFrame(() => {
      if (!mapSvg.querySelector(".prefecture-label-layer")) buildPrefectureMapLabels(mapSvg);
    });
  }
  const data = buildHeatmapData();
  state.heatmapData = data;
  const values = data.rankedPrefectures.map((item) => heatmapScaleRate(item.averageRate));
  const min = values.length ? Math.min(...values) : null;
  const max = values.length ? Math.max(...values) : null;
  const highest = data.rankedPrefectures[0];
  const lowest = data.rankedPrefectures.length ? data.rankedPrefectures[data.rankedPrefectures.length - 1] : null;
  const allPrefecturesTied = Number.isFinite(min) && min === max;
  $("#heatmapMapTitle").textContent = `${data.term.label}平均金利`;
  $("#heatmapSummary").textContent = `${data.term.label} / ${fmt(data.rankedPrefectures.length)}都道府県 / 地域金融機関 ${fmt(data.regionalInstitutions.length)}先 / ネット銀行 ${fmt(data.onlineInstitutions.length)}先`;
  $("#heatmapSummaryCards").innerHTML = [
    summaryCardHtml("地域金融機関・全国平均", formatRate(data.nationalAverage), `${fmt(data.regionalInstitutions.length)}金融機関を均等平均`, "national"),
    summaryCardHtml("最高の都道府県", highest ? formatRate(highest.averageRate) : "—", allPrefecturesTied ? `${fmt(data.rankedPrefectures.length)}都道府県が同率` : highest ? `${highest.prefecture}・${fmt(highest.institutionCount)}金融機関` : "比較可能データなし", "highest"),
    summaryCardHtml("最低の都道府県", lowest ? formatRate(lowest.averageRate) : "—", allPrefecturesTied ? `${fmt(data.rankedPrefectures.length)}都道府県が同率` : lowest ? `${lowest.prefecture}・${fmt(lowest.institutionCount)}金融機関` : "比較可能データなし", "lowest"),
    summaryCardHtml("算出対象", `${fmt(data.rankedPrefectures.length)} / 47`, `比較可能 ${fmt(data.regionalRecords.length)}明細`, "coverage")
  ].join("");
  renderHeatmapLegend(min, max);
  $$(".prefecture-shape").forEach((shape) => {
    const item = data.prefectures.get(shape.dataset.prefecture);
    const hasData = item && Number.isFinite(item.averageRate);
    const fillColor = heatmapColor(item?.averageRate, min, max);
    shape.style.setProperty("fill", fillColor, "important");
    shape.classList.toggle("has-data", Boolean(hasData));
    shape.classList.toggle("no-data", !hasData);
    shape.classList.toggle("is-selected", shape.dataset.prefecture === state.heatmapSelectedPrefecture);
    shape.setAttribute("aria-label", hasData ? `${item.prefecture} ${data.term.label}平均 ${formatRate(item.averageRate)}` : `${shape.dataset.prefecture} データなし`);
    const label = svgPrefectureLabel(shape.dataset.prefecture);
    if (label) {
      const labelColor = heatmapLabelColor(fillColor, hasData);
      label.style.fill = labelColor;
      label.classList.toggle("is-light-label", labelColor === "#ffffff");
      label.classList.toggle("is-dark-label", labelColor !== "#ffffff");
    }
  });
  let previousHeatmapRate = null;
  let displayedHeatmapRank = 0;
  const rankedWithTies = data.rankedPrefectures.map((item, index) => {
    const comparableRate = heatmapScaleRate(item.averageRate);
    if (index === 0 || comparableRate !== previousHeatmapRate) displayedHeatmapRank = index + 1;
    previousHeatmapRate = comparableRate;
    return { item, rank: displayedHeatmapRank };
  });
  $("#heatmapRanking").innerHTML = rankedWithTies.length ? rankedWithTies.map(({ item, rank }) => `
    <button class="heatmap-ranking-row ${item.prefecture === state.heatmapSelectedPrefecture ? "is-selected" : ""}" data-prefecture="${esc(item.prefecture)}" type="button">
      <span class="heatmap-rank-number">${rank}</span><span class="heatmap-rank-name">${esc(item.prefecture)}</span>
      <strong>${esc(formatRate(item.averageRate))}</strong><small>${fmt(item.institutionCount)}金融機関</small>
    </button>`).join("") : '<div class="heatmap-empty">比較可能な都道府県データがありません。</div>';
  $$(".heatmap-ranking-row").forEach((button) => button.addEventListener("click", () => {
    state.heatmapSelectedPrefecture = button.dataset.prefecture;
    renderHeatmapSelection();
  }));
  renderHeatmapSelection();
  renderOnlineBankSection();
}
function showHeatmapTooltip(event, prefecture) {
  const item = state.heatmapData?.prefectures.get(prefecture);
  const tooltip = $("#tooltip");
  if (!item || !Number.isFinite(item.averageRate)) {
    tooltip.innerHTML = `<strong>${esc(prefecture)}</strong><div class="tooltip-grid"><span class="tooltip-key">対象年限</span><span>${esc(state.heatmapData?.term.label || "—")}</span><span class="tooltip-key">平均金利</span><span>比較可能データなし</span></div>`;
  } else {
    const entries = [["対象年限", state.heatmapData.term.label], ["平均金利", formatRate(item.averageRate)], ["金融機関数", `${fmt(item.institutionCount)}先`], ["比較可能明細", `${fmt(item.comparableCount)}件`], ["最高金利", formatRate(item.maximumRate)], ["最低金利", formatRate(item.minimumRate)]];
    tooltip.innerHTML = `<strong>${esc(prefecture)}</strong><div class="tooltip-grid">${entries.map(([key, value]) => `<span class="tooltip-key">${esc(key)}</span><span>${esc(value)}</span>`).join("")}</div>`;
  }
  tooltip.style.display = "block";
  moveTooltip(event);
}
function renderHeatmapSelection() {
  const data = state.heatmapData;
  if (!data) return;
  $$(".prefecture-shape").forEach((tile) => tile.classList.toggle("is-selected", tile.dataset.prefecture === state.heatmapSelectedPrefecture));
  $$(".heatmap-ranking-row").forEach((row) => row.classList.toggle("is-selected", row.dataset.prefecture === state.heatmapSelectedPrefecture));
  const detail = $("#heatmapPrefectureDetail");
  const item = data.prefectures.get(state.heatmapSelectedPrefecture);
  if (!item || !Number.isFinite(item.averageRate)) {
    detail.innerHTML = state.heatmapSelectedPrefecture
      ? `<div class="heatmap-detail-heading"><div><h3>${esc(state.heatmapSelectedPrefecture)}・${esc(data.term.label)}</h3><p class="muted">選択条件に一致する比較可能データがありません。</p></div></div>`
      : '<div class="heatmap-empty">地図またはランキングから都道府県を選択してください。</div>';
    return;
  }
  const rows = item.institutions.map((institution, index) => `<tr><td>${index + 1}</td><th scope="row">${institutionProfileLink(institution.institution)}</th><td class="rate">${esc(formatRate(institution.averageRate))}</td><td>${esc(formatRate(institution.maximumRate))}</td><td>${fmt(institution.records.length)}件</td><td><button class="btn small heatmap-search-institution" data-institution="${esc(institution.institution)}" data-prefecture="${esc(item.prefecture)}" type="button">検索</button></td></tr>`).join("");
  detail.innerHTML = `<div class="heatmap-detail-heading"><div><p class="section-kicker">PREFECTURE DETAIL</p><h3>${esc(item.prefecture)}・${esc(data.term.label)}</h3><p class="muted">平均 ${esc(formatRate(item.averageRate))} / ${fmt(item.institutionCount)}金融機関 / 比較可能 ${fmt(item.comparableCount)}明細</p></div><button class="btn heatmap-search-prefecture" data-prefecture="${esc(item.prefecture)}" type="button">キャンペーン検索で見る</button></div>
    <div class="table-scroll"><table class="heatmap-detail-table"><thead><tr><th>順位</th><th>金融機関</th><th>機関内平均</th><th>最高金利</th><th>明細数</th><th>検索</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function renderOnlineBankSection() {
  const data = state.heatmapData;
  const institutions = data?.selectedTypeRankingInstitutions || [];
  const rankingRecords = data?.selectedTypeRankingRecords || [];
  $("#onlineBankHeadline").textContent = institutions.length ? `平均 ${formatRate(data.selectedTypeRankingAverage)} / ${fmt(institutions.length)}行` : "比較可能データなし";
  if (!institutions.length) {
    $("#onlineBankResults").innerHTML = '<div class="heatmap-empty">選択した金融機関種別に一致するランキングデータがありません。</div>';
    return;
  }
  const highestInstitution = [...institutions].sort((a, b) => b.maximumRate - a.maximumRate || a.institution.localeCompare(b.institution, "ja"))[0];
  $("#onlineBankResults").innerHTML = `<div class="online-bank-summary">${summaryCardHtml("選択業種平均", formatRate(data.selectedTypeRankingAverage), `${fmt(institutions.length)}行を均等平均`, "online")}${summaryCardHtml("最高金利", formatRate(highestInstitution.maximumRate), highestInstitution.institution, "highest")}${summaryCardHtml("比較可能明細", `${fmt(rankingRecords.length)}件`, `${data.term.label}・選択商品区分`, "coverage")}</div>
    <div class="table-scroll"><table class="heatmap-detail-table online-bank-table"><thead><tr><th>順位</th><th>ネット銀行</th><th>機関内平均</th><th>最高金利</th><th>明細数</th><th>検索</th></tr></thead><tbody>${institutions.map((item, index) => `<tr><td>${index + 1}</td><th scope="row">${institutionProfileLink(item.institution)}</th><td class="rate">${esc(formatRate(item.averageRate))}</td><td>${esc(formatRate(item.maximumRate))}</td><td>${fmt(item.records.length)}件</td><td><button class="btn small heatmap-search-institution" data-institution="${esc(item.institution)}" data-online="true" type="button">検索</button></td></tr>`).join("")}</tbody></table></div>`;
}
function transferHeatmapToTimeline({ prefecture = "", institution = "", online = false } = {}) {
  const data = state.heatmapData;
  if (!data) return;
  clearFilters(false);
  setSelectedValues("#productTypeFilter", data.products);
  setSelectedValues("#statusFilter", data.statuses);
  if (prefecture) setSelectedValues("#prefectureFilter", [prefecture]);
  if (online) setSelectedValues("#institutionTypeFilter", ["ネット銀行"]);
  else if (data.institutionTypes.length) setSelectedValues("#institutionTypeFilter", data.institutionTypes);
  if (data.term.key === "ordinary") {
    $("#termSearch").value = "";
    state.timelineExactTermKey = "";
  } else {
    $("#termSearch").value = data.term.label;
    state.timelineExactTermKey = data.term.key;
  }
  $("#institutionSearch").value = institution;
  applyFilters();
  setActiveView("timeline", { scroll: true });
  window.requestAnimationFrame(() => $("#filtersPanel")?.scrollIntoView({ behavior: "smooth", block: "start" }));
}

function selectedValues(id) {
  return Array.from($(id).selectedOptions).map((o) => o.value);
}
function setSelectedValues(id, values) {
  const wanted = new Set(values);
  Array.from($(id).options).forEach((o) => { o.selected = wanted.has(o.value); });
}
function uniqueSorted(field) {
  const values = [...new Set(state.records.map((r) => text(r[field]).trim()).filter(Boolean))];
  if (field === "prefecture") return values.sort(comparePrefectures);
  if (field === "region") return values.sort((a, b) => (REGION_RANK.get(a) ?? 999) - (REGION_RANK.get(b) ?? 999) || a.localeCompare(b, "ja"));
  return values.sort((a,b) => a.localeCompare(b, "ja"));
}

function comparePrefectures(a, b) {
  const aRank = PREFECTURE_RANK.get(a);
  const bRank = PREFECTURE_RANK.get(b);
  if (aRank !== undefined && bRank !== undefined) return aRank - bRank;
  if (aRank !== undefined) return -1;
  if (bRank !== undefined) return 1;
  return a.localeCompare(b, "ja");
}
function fillSelect(id, values) {
  $(id).innerHTML = values.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join("");
}
const INSTITUTION_TYPE_ORDER = [
  "都市銀行", "地方銀行", "ネット銀行", "その他銀行",
  "信用金庫", "信用組合", "JA等", "労働金庫"
];
function canonicalInstitutionType(value, institutionName = "") {
  let type = text(value).replace(/\s+/g, "");
  const name = text(institutionName).replace(/\s+/g, "");
  if (["JA", "JA等", "JAバンク", "JAマリンバンク", "JFマリンバンク", "農業協同組合", "農協"].includes(type)) {
    type = "JA等";
  } else if (["地銀", "地方銀行", "第二地銀", "第二地方銀行"].includes(type)) {
    type = "地方銀行";
  } else if (["ネット銀行", "ネット銀行等", "新たな形態の銀行", "インターネット銀行"].includes(type)) {
    type = "ネット銀行";
  } else if (["信託銀行", "その他銀行", "その他の銀行", "銀行", "政府系金融機関", "外国銀行", "外国銀行（在日拠点）"].includes(type)) {
    type = "その他銀行";
  } else if (type === "ゆうちょ銀行") {
    type = "都市銀行";
  }
  if (/^(三菱UFJ銀行|三井住友銀行|みずほ銀行|りそな銀行|埼玉りそな銀行|ゆうちょ銀行)/.test(name)) type = "都市銀行";
  if (/^(SMBC信託銀行|みずほ信託銀行|三井住友信託銀行|三菱UFJ信託銀行|野村信託銀行|オリックス銀行)/.test(name)) type = "その他銀行";
  if (/^(PayPay銀行|UI銀行|auじぶん銀行|みんなの銀行|イオン銀行|セブン銀行|ソニー銀行|ローソン銀行|楽天銀行|住信SBIネット銀行|GMOあおぞらネット銀行|大和ネクスト銀行|０１銀行|01銀行|ドコモSMTBネット銀行)/.test(name)) type = "ネット銀行";
  if (/^(愛媛銀行|群馬銀行|四国銀行|千葉興業銀行)/.test(name)) type = "地方銀行";
  if (name.includes("商工中金") || name.includes("商工組合中央金庫")) type = "その他銀行";
  if (!type && (/^JA/.test(name) || /農業協同組合|農協/.test(name))) type = "JA等";
  return type;
}
window.DEPOSIT_INSTITUTION_TYPE_ORDER = [...INSTITUTION_TYPE_ORDER];
window.canonicalDepositInstitutionType = canonicalInstitutionType;
function institutionTypeOptions({ includeOnline = true } = {}) {
  const available = new Set(state.records.map((record) => record.institution_type).filter(Boolean));
  const ordered = INSTITUTION_TYPE_ORDER.filter((type) => available.has(type) && (includeOnline || type !== "ネット銀行"));
  const known = new Set(INSTITUTION_TYPE_ORDER);
  const unexpected = [...available]
    .filter((type) => !known.has(type) && (includeOnline || type !== "ネット銀行"))
    .sort((a, b) => a.localeCompare(b, "ja"));
  return [...ordered, ...unexpected];
}
function normalizeRecord(record, index) {
  const fields = ["region","prefecture","institution_name","institution_type","product_type","campaign_name","campaign_start_date","rate_effective_from","rate_valid_to","rate_confirmed_from","rate_date_basis","term","interest_rate","applied_rate","standard_rate","maximum_rate","bonus_margin","tax_basis","achievement_state","currency","tiered_rate","amount_band","ranking_rate","rate_condition","eligibility_conditions","deposit_amount","product_url","status","review_notes","source_reviewed_on","institution_metadata_source","source_sha256","rate_risk_class","requires_investment_purchase","renewal_stage","ranking_eligible","source_document_id"];
  const normalized = { _index: index, history_only:record.history_only === true, preserve_historical_analytics:record.preserve_historical_analytics === true, review_required:record.review_required, record_classification:record.record_classification || "" };
  fields.forEach((f) => { normalized[f] = text(record[f]); });
  normalized.region = canonicalRegion(normalized.region, normalized.prefecture);
  normalized.institution_type = canonicalInstitutionType(normalized.institution_type, normalized.institution_name);
  normalized.campaign_end_date = record.campaign_end_date == null ? "" : text(record.campaign_end_date);
  // Official rate-version validity window. Raw recruitment dates remain in JSON.
  if (normalized.rate_effective_from || normalized.rate_valid_to) {
    normalized.original_campaign_start_date = normalized.campaign_start_date;
    normalized.original_campaign_end_date = normalized.campaign_end_date;
    if (/^\d{4}-\d{2}-\d{2}$/.test(normalized.rate_effective_from) && (!normalized.campaign_start_date || normalized.rate_effective_from > normalized.campaign_start_date)) normalized.campaign_start_date = normalized.rate_effective_from;
    if (/^\d{4}-\d{2}-\d{2}$/.test(normalized.rate_valid_to) && (!normalized.campaign_end_date || normalized.rate_valid_to < normalized.campaign_end_date)) normalized.campaign_end_date = normalized.rate_valid_to;
  }
  normalized._sourceStatus = normalized.status;
  normalized.status = effectiveStatus(normalized);
  normalized._statusDerived = normalized.status !== normalized._sourceStatus;
  normalized._searchInstitution = normalized.institution_name.toLocaleLowerCase("ja");
  normalized._searchCampaign = normalized.campaign_name.toLocaleLowerCase("ja");
  normalized._searchTerm = normalized.term.toLocaleLowerCase("ja");
  normalized._searchRate = `${normalized.interest_rate} ${normalized.rate_condition}`.toLocaleLowerCase("ja");
  normalized._analyticsTermKey = classifyAnalyticsTerm(normalized.term);
  const rateDetails = record.rate_details || record.rate_components || {};
  ["applied_rate","standard_rate","maximum_rate","bonus_margin","tax_basis","achievement_state","currency","tiered_rate","amount_band","ranking_rate"].forEach((field) => {
    if (!normalized[field]) normalized[field] = text(rateDetails[field]);
  });
  const comparableRate = parseComparableInterestRate(normalized.interest_rate);
  normalized._comparableRate = comparableRate.value;
  normalized._rateExclusionReason = comparableRate.reason;
  normalized._rateSource = comparableRate.source;
  const standardComparable = parseComparableInterestRate(normalized.standard_rate || normalized.applied_rate || normalized.interest_rate);
  const maximumComparable = parseComparableInterestRate(normalized.maximum_rate || normalized.ranking_rate || normalized.interest_rate);
  normalized._standardComparableRate = standardComparable.value;
  normalized._maximumComparableRate = maximumComparable.value;
  if (Number(record.renewal_stage || 1) > 1 || record.ranking_eligible === false) {
    normalized._comparableRate = normalized._standardComparableRate = normalized._maximumComparableRate = null;
    normalized._rateExclusionReason = "現在の比較対象外（通常商品への区分整理・旧金利・継続専用等。確認事項を参照）";
  }
  const maturity = estimateMaturity(normalized);
  normalized.estimated_maturity_start_date = maturity.start;
  normalized.estimated_maturity_end_date = maturity.end;
  normalized.estimated_maturity_period = maturity.period;
  normalized.maturity_estimation_note = maturity.note;
  normalized._maturityYears = maturity.years;
  normalized._maturitySort = maturity.start;
  normalized._groupKey = groupKey(normalized);
  normalized._campaignKey = campaignKey(normalized);
  return normalized;
}

function latestUpdateIdentity(record) {
  return ["institution_name", "campaign_name", "campaign_start_date", "campaign_end_date", "term", "interest_rate", "rate_condition", "product_url"]
    .map((field) => text(record[field])).join("␟");
}

function markLatestUpdateRecords() {
  const expectedAddedEnd = LATEST_UPDATE.addedStartIndex + LATEST_UPDATE.addedCount;
  const updatedKeys = new Set(LATEST_UPDATE.updatedRecordKeys);
  state.records.forEach((record) => {
    record._latestUpdateType = "";
    if (record._index >= LATEST_UPDATE.addedStartIndex && record._index < expectedAddedEnd) {
      record._latestUpdateType = "added";
    } else if (updatedKeys.has(latestUpdateIdentity(record))) {
      record._latestUpdateType = "updated";
    }
  });
}

function latestUpdateRecords() {
  return state.records.filter((record) => record._latestUpdateType);
}

function renderLatestUpdate() {
  const records = latestUpdateRecords();
  const added = records.filter((record) => record._latestUpdateType === "added");
  const updated = records.filter((record) => record._latestUpdateType === "updated");
  const institutions = new Map();

  records.forEach((record) => {
    if (!institutions.has(record.institution_name)) institutions.set(record.institution_name, []);
    institutions.get(record.institution_name).push(record);
  });
  const latestInstitutionItems = [...institutions.entries()].sort((a, b) => a[0].localeCompare(b[0], "ja"));

  const campaignCount = new Set(records.map((record) => `${record.institution_name}\u0000${record.campaign_name}`)).size;
  const regionCounts = new Map();
  records.forEach((record) => {
    const region = record.region || "地域未設定";
    regionCounts.set(region, (regionCounts.get(region) || 0) + 1);
  });

  $("#latestUpdateDate").textContent = LATEST_UPDATE.label;
  $("#latestUpdateLead").textContent = LATEST_UPDATE.leadText || `${LATEST_UPDATE.segmentLabel}${fmt(LATEST_UPDATE.reviewedInstitutionCount)}先を再照査し、現行金利を確認できた${fmt(LATEST_UPDATE.ordinaryBaseAddedCount)}先を普通預金金利履歴へ追加しました。`;
  $("#latestUpdateMetrics").innerHTML = [
    [LATEST_UPDATE.primaryMetricLabel || "新しく追加", LATEST_UPDATE.addedCount, "件"],
    ["内容を更新", LATEST_UPDATE.updatedCount || updated.length, "件"],
    [LATEST_UPDATE.segmentMetricLabel, LATEST_UPDATE.reviewedInstitutionCount, "先"],
    ["現在の総明細", LATEST_UPDATE.expectedTotalRecords, "件"]
  ].map(([label, value, unit]) => `<div class="latest-update-metric"><span>${esc(label)}</span><strong>${fmt(value)}</strong><small>${unit}</small></div>`).join("");

  $("#latestUpdateCompact").innerHTML = `<div class="latest-update-summary-text">
    <strong>${LATEST_UPDATE.compactText || `${LATEST_UPDATE.segmentLabel}${fmt(LATEST_UPDATE.ordinaryBaseAddedCount)}先・${fmt(LATEST_UPDATE.ordinaryBaseAddedCount)}明細を普通預金金利履歴へ追加`}</strong>
  </div><div class="latest-update-region-list" aria-label="今回の整理内容">
    <span>今回追加 ${fmt(new Set(added.map(row => row.institution_name)).size)}金融機関・${fmt(new Set(added.map(row => row.source_document_id || [row.institution_name,row.campaign_name].join("|"))).size)}募集情報</span>
    <span>通常金利・常設優遇 ${fmt(LATEST_UPDATE.ordinaryBaseAddedCount || 0)}条件を収録</span>
    <span>対象金融機関：${(LATEST_UPDATE.featuredInstitutions || latestInstitutionItems.map(([institution]) => institution)).slice(0,5).map(esc).join("、")}${(LATEST_UPDATE.featuredInstitutions || []).length > 5 ? " ほか" : ""}</span>
  </div>`;

  const detailsToggle = $("#latestUpdateDetailsToggle");
  if (detailsToggle) detailsToggle.textContent = `新しく追加した金融機関（${fmt(latestInstitutionItems.length)}機関）を表示`;

  $("#latestUpdateList").innerHTML = latestInstitutionItems.map(([institution, institutionRecords]) => {
    const campaigns = [...new Set(institutionRecords.map((record) => record.campaign_name).filter(Boolean))];
    const campaignSummary = campaigns.slice(0, 4).join("、") + (campaigns.length > 4 ? `、ほか${fmt(campaigns.length - 4)}商品` : "");
    return `<article class="latest-update-item">
      <div class="latest-update-item-head"><h3>${esc(institution)}</h3><div><span class="update-badge added">今回反映</span></div></div>
      <p>${esc(campaignSummary || "商品名未設定")}</p>
      <small>${fmt(institutionRecords.length)}明細・公式資料を照査済み</small>
    </article>`;
  }).join("");

  const showLatestOnly = $("#showLatestOnly");
  if (showLatestOnly) {
    showLatestOnly.hidden = records.length === 0;
    showLatestOnly.classList.remove("hidden");
  }

  const countsMatch = state.records.length === LATEST_UPDATE.expectedTotalRecords
    && added.length === LATEST_UPDATE.addedCount
    && updated.length === LATEST_UPDATE.updatedRecordKeys.length;
  if (!countsMatch) {
    $("#latestUpdateLead").textContent = "今回の更新情報と読み込んだJSONの件数が一致しません。全データは表示できますが、更新欄は確認が必要です。";
    $("#latestUpdatePanel").classList.add("has-warning");
  }
}

function renderMetadataHistory() {
  const notes = Array.isArray(state.metadata.notes) ? state.metadata.notes : [];
  const summary = $("#metadataNotesSummary");
  const toggle = $("#metadataNotesToggle");
  $("#metadataNotes").innerHTML = notes.length ? notes.map((note) => `<li>${esc(note)}</li>`).join("") : "<li>整備履歴はありません。</li>";
  if (summary) summary.textContent = notes.length
    ? `過去のデータ整備履歴は${fmt(notes.length)}件あります。通常は非表示にし、必要なときだけ開けます。`
    : "過去のデータ整備履歴はありません。";
  if (toggle) toggle.textContent = notes.length ? `過去の整備履歴 ${fmt(notes.length)}件を表示` : "整備履歴を表示";
}

async function loadData() {
  try {
    const [response,baseHistoryResponse,eventsResponse] = await Promise.all([
      fetch(DATA_URL, { cache: "no-store" }),
      fetch(BASE_RATE_HISTORY_URL, { cache: "no-store" }),
      fetch("r1_data/ordinary_campaign_events.json?v=20261120-4", { cache: "no-store" })
    ]);
    if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
    if (!eventsResponse.ok) throw new Error("普通預金キャンペーン情報を読み込めません");
    if (!baseHistoryResponse.ok) throw new Error(`base_rate_history.json: HTTP ${baseHistoryResponse.status} ${baseHistoryResponse.statusText}`);
    let payload;
    try {
      payload = await response.json();
      const baseHistoryPayload = await baseHistoryResponse.json();
      state.baseRateHistory = filterSupersededBaseRateRowsV20261119(Array.isArray(baseHistoryPayload) ? baseHistoryPayload : (baseHistoryPayload.records || []));
    }
    catch (error) { throw new Error(`JSONの解析に失敗しました: ${error.message}`); }
    if (!payload || !Array.isArray(payload.records)) throw new Error("JSONに records 配列がありません。");

    const eventPayload = await eventsResponse.json();
    const eventRecords = Array.isArray(eventPayload.records) ? eventPayload.records : [];
    payload.records = [...payload.records, ...eventRecords];
    state.metadata = {...(payload.metadata || {}), record_count: payload.records.length};
    state.records = payload.records.map(normalizeRecord);
    markLatestUpdateRecords();
    initializeUi();

    const metadataCount = Number(state.metadata.record_count);
    if (Number.isFinite(metadataCount) && metadataCount !== state.records.length) {
      showWarning(`metadata.record_count（${fmt(metadataCount)}件）と records の実件数（${fmt(state.records.length)}件）が一致しません。画面は records の実件数を使用します。`);
    }
    $("#loadStatus").textContent = "データ読込完了";
    $("#loadStatus").classList.add("ready");
    $("#app").setAttribute("aria-busy", "false");
  } catch (error) {
    showFatalError(`campaign_all.jsonを読み込めませんでした。起動ファイルからローカルHTTPサーバーを開始し、campaign_all.jsonがindex.htmlと同じフォルダーにあることを確認してください。\n\n詳細: ${error.message}`);
  }
}

function initializeUi() {
  $("#updatedAt").textContent = `掲載データ最終反映: ${LATEST_UPDATE.publishedOn}`;
  fillSelect("#regionFilter", uniqueSorted("region"));
  fillSelect("#prefectureFilter", uniqueSorted("prefecture"));
  fillSelect("#institutionTypeFilter", institutionTypeOptions());
  fillSelect("#productTypeFilter", uniqueSorted("product_type"));
  fillSelect("#statusFilter", ["開催中","開催予定","終了済み","過去履歴","要確認"].filter((s) => state.records.some((r) => r.status === s)));
  setSelectedValues("#statusFilter", ["開催中","開催予定"]);
  const maturityYears = [...new Set(state.records.flatMap((r) => r._maturityYears))].sort((a,b) => b-a);
  $("#maturityYearFilter").innerHTML = `<option value="">指定なし</option>${maturityYears.map((year) => `<option value="${year}">${year}年</option>`).join("")}`;
  const maturityEstimable = state.records.filter((r) => r._maturityYears.length).length;
  $("#maturityCoverage").textContent = `推定可能 ${fmt(maturityEstimable)}件 / ${fmt(state.records.length)}件。年を指定すると開催状況を全件に切り替えます。`;
  fillSelect("#analyticsRegionFilter", uniqueSorted("region"));
  fillSelect("#analyticsPrefectureFilter", uniqueSorted("prefecture"));
  fillSelect("#analyticsProductFilter", uniqueSorted("product_type"));
  resetAnalyticsControls(false);
  fillSelect("#heatmapProductFilter", uniqueSorted("product_type"));
  fillSelect("#heatmapInstitutionTypeFilter", institutionTypeOptions());
  fillSelect("#heatmapStatusFilter", ["開催中", "開催予定", "終了済み", "要確認"].filter((status) => state.records.some((record) => record.status === status)));
  resetHeatmapControls(false);
  $("#heatmapRateBasis").value = "maximum";
  renderJapanTileMap();

  renderLatestUpdate();
  renderMetadataHistory();

  if (isCompactViewport()) {
    state.ganttPageSize = 10;
    state.tablePageSize = 20;
    $("#ganttPageSize").value = "10";
    $("#tablePageSize").value = "20";
  }
  syncMobileSortControls();
  bindEvents();
  setActiveView(viewFromHash(), { updateHash: false, render: false });
  applyFilters();
  if (state.activeView === "analytics") renderRateAnalytics();
  if (state.activeView === "heatmap") renderPrefectureHeatmap();
  document.dispatchEvent(new CustomEvent("deposit-data-ready"));
  scheduleDailyStatusRefresh();
}

function bindEvents() {
  $$(".workspace-tab").forEach((tab) => {
    tab.addEventListener("click", () => setActiveView(tab.dataset.view, { scroll: true }));
    tab.addEventListener("keydown", handleWorkspaceTabKeydown);
  });
  window.addEventListener("hashchange", () => setActiveView(viewFromHash(), { updateHash: false, scroll: true }));
  ["#regionFilter","#prefectureFilter","#institutionTypeFilter","#productTypeFilter","#statusFilter","#reviewFilter"].forEach((id) => {
    $(id).addEventListener("change", scheduleFilter);
  });
  ["#startFrom","#startTo","#endFrom","#endTo"].forEach((id) => {
    $(id).addEventListener("change", () => {
      deactivateQuickDatePreset();
      scheduleFilter();
    });
  });
  $("#maturityYearFilter").addEventListener("change", () => {
    if ($("#maturityYearFilter").value) setSelectedValues("#statusFilter", []);
    scheduleFilter();
  });
  ["#institutionSearch","#campaignSearch","#rateSearch"].forEach((id) => {
    $(id).addEventListener("input", scheduleFilter);
  });
  $("#termSearch").addEventListener("input", () => {
    state.timelineExactTermKey = "";
    scheduleFilter();
  });
  $("#clearFilters").addEventListener("click", clearFilters);
  $("#activeOnly").addEventListener("click", () => quickStatus(["開催中"]));
  $("#activeScheduled").addEventListener("click", () => quickStatus(["開催中","開催予定"]));
  $("#reviewOnly").addEventListener("click", () => { clearFilters(false); $("#reviewFilter").value = "yes"; applyFilters(); });
  $("#showLatestOnly")?.addEventListener("click", () => {
    clearFilters(false);
    state.latestOnly = true;
    setSelectedValues("#statusFilter", []);
    setActiveView("timeline", { scroll: true, render: false });
    applyFilters();
    $("#showLatestOnly").classList.add("hidden");
    $("#showAllData").classList.remove("hidden");
  });
  $("#showAllData")?.addEventListener("click", () => {
    clearFilters(false);
    setSelectedValues("#statusFilter", ["開催中", "開催予定"]);
    applyFilters();
    $("#showAllData").classList.add("hidden");
    $("#showLatestOnly").classList.remove("hidden");
  });
  $$(".date-preset").forEach((button) => {
    button.addEventListener("click", () => setQuickStartYear(Number(button.dataset.year), button.dataset.label || button.textContent.trim(), button));
  });
  $("#clearDatePreset").addEventListener("click", clearDatePreset);
  $("#ganttPageSize").addEventListener("change", (e) => { state.ganttPageSize = Number(e.target.value); state.ganttPage = 1; renderGantt(); });
  $("#tablePageSize").addEventListener("change", (e) => { state.tablePageSize = Number(e.target.value); state.tablePage = 1; renderTable(); });
  $("#ganttPrev").addEventListener("click", () => { state.ganttPage--; renderGantt(); });
  $("#ganttNext").addEventListener("click", () => { state.ganttPage++; renderGantt(); });
  $("#tablePrev").addEventListener("click", () => { state.tablePage--; renderTable(); });
  $("#tableNext").addEventListener("click", () => { state.tablePage++; renderTable(); });
  $("#dateIssuePrev").addEventListener("click", () => { state.dateIssuePage--; renderDateIssues(); });
  $("#dateIssueNext").addEventListener("click", () => { state.dateIssuePage++; renderDateIssues(); });
  $("#clearFocus").addEventListener("click", clearFocus);
  ["#analyticsDateFrom","#analyticsDateTo","#analyticsPrefectureFilter","#analyticsProductFilter","#analyticsDisplayMode","#analyticsRateBasis"].forEach((id) => $(id).addEventListener("change", scheduleAnalytics));
  $("#analyticsRegionFilter").addEventListener("change", () => {
    updateAnalyticsPrefectureOptions();
    scheduleAnalytics();
  });
  $("#resetAnalytics").addEventListener("click", () => resetAnalyticsControls(true));
  $$(".heatmap-term-button").forEach((button) => button.addEventListener("click", () => {
    if (button.disabled) return;
    state.heatmapTermKey = button.dataset.heatmapTerm;
    state.heatmapSelectedPrefecture = "";
    $$(".heatmap-term-button").forEach((item) => {
      const active = item === button;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-pressed", active ? "true" : "false");
    });
    scheduleHeatmap();
  }));
  $("#heatmapProductFilter").addEventListener("change", () => {
    syncHeatmapTermControls();
    state.heatmapSelectedPrefecture = "";
    state.heatmapRendered = false;
    if (state.activeView === "heatmap") renderPrefectureHeatmap();
  });
  ["#heatmapInstitutionTypeFilter", "#heatmapStatusFilter", "#heatmapCampaignDateFrom", "#heatmapCampaignDateTo", "#heatmapRateBasis"].forEach((id) => $(id).addEventListener("change", () => {
    state.heatmapSelectedPrefecture = "";
    scheduleHeatmap();
  }));
  $("#resetHeatmap").addEventListener("click", () => resetHeatmapControls(true));
  $("#heatmapTabPanel").addEventListener("click", (event) => {
    const prefectureButton = event.target.closest(".heatmap-search-prefecture");
    if (prefectureButton) transferHeatmapToTimeline({ prefecture: prefectureButton.dataset.prefecture });
    const institutionButton = event.target.closest(".heatmap-search-institution");
    if (institutionButton) transferHeatmapToTimeline({
      prefecture: institutionButton.dataset.prefecture || "",
      institution: institutionButton.dataset.institution || "",
      online: institutionButton.dataset.online === "true"
    });
  });
  $("#mobileFilterToggle")?.addEventListener("click", toggleMobileFilters);
  $("#mobileSortKey")?.addEventListener("change", (event) => {
    state.sortKey = event.target.value;
    state.tablePage = 1;
    renderTable();
  });
  $("#mobileSortDir")?.addEventListener("change", (event) => {
    state.sortDir = event.target.value === "asc" ? "asc" : "desc";
    state.tablePage = 1;
    renderTable();
  });
  $$("#detailTable th[data-sort]").forEach((th) => th.addEventListener("click", () => changeSort(th.dataset.sort)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") hideTooltip(); });
}

function toggleMobileFilters() {
  const panel = $("#filtersPanel");
  const button = $("#mobileFilterToggle");
  if (!panel || !button) return;
  const collapsed = panel.classList.toggle("is-collapsed");
  button.setAttribute("aria-expanded", collapsed ? "false" : "true");
  button.textContent = collapsed ? "条件を開く" : "条件を閉じる";
}
function syncMobileSortControls() {
  const key = $("#mobileSortKey");
  const dir = $("#mobileSortDir");
  if (key) key.value = state.sortKey;
  if (dir) dir.value = state.sortDir;
}

function scheduleFilter() {
  window.clearTimeout(state.debounceTimer);
  state.debounceTimer = window.setTimeout(applyFilters, 140);
}
function quickStatus(statuses) {
  clearFilters(false);
  setSelectedValues("#statusFilter", statuses);
  applyFilters();
}
function deactivateQuickDatePreset() {
  state.quickDateRange = null;
  state.quickDateLabel = "";
  $$(".date-preset").forEach((button) => {
    button.classList.remove("is-active");
    button.setAttribute("aria-pressed", "false");
  });
  const status = $("#quickPeriodStatus");
  if (status) status.textContent = "年のボタンを押すと、キャンペーン開始日「以上」だけをその年の1月1日に設定します。";
}
function setQuickStartYear(year, label, activeButton) {
  if (!Number.isInteger(year) || year < 1900 || year > 9999) return;
  const from = `${year}-01-01`;
  state.quickDateRange = { from };
  state.quickDateLabel = label;

  // 年始基準の指定: キャンペーン開始日「以上」だけを設定し、終了日の条件は設定しない。
  $("#startFrom").value = from;
  $("#startTo").value = "";
  $("#endFrom").value = "";
  $("#endTo").value = "";

  $$(".date-preset").forEach((button) => {
    const active = button === activeButton;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
  });
  // 過去の終了済みキャンペーンも含めて確認できるよう、開催状況は全件に切り替える。
  setSelectedValues("#statusFilter", []);
  $("#quickPeriodStatus").textContent = `${label}: キャンペーン開始日 ${from} 以降（終了日の条件なし・開催状況は全件）`;
  state.focusKey = null;
  applyFilters();
}
function clearDatePreset() {
  ["#startFrom","#startTo","#endFrom","#endTo"].forEach((id) => { $(id).value = ""; });
  deactivateQuickDatePreset();
  state.focusKey = null;
  applyFilters();
}
function clearFilters(run = true) {
  ["#regionFilter","#prefectureFilter","#institutionTypeFilter","#productTypeFilter","#statusFilter"].forEach((id) => setSelectedValues(id, []));
  ["#institutionSearch","#campaignSearch","#termSearch","#rateSearch","#startFrom","#startTo","#endFrom","#endTo"].forEach((id) => { $(id).value = ""; });
  $("#maturityYearFilter").value = "";
  $("#reviewFilter").value = "all";
  deactivateQuickDatePreset();
  state.focusKey = null;
  state.timelineExactTermKey = "";
  state.latestOnly = false;
  if (run) applyFilters();
}

function applyFilters() {
  const f = {
    regions: new Set(selectedValues("#regionFilter")),
    prefectures: new Set(selectedValues("#prefectureFilter")),
    institutionTypes: new Set(selectedValues("#institutionTypeFilter")),
    productTypes: new Set(selectedValues("#productTypeFilter")),
    statuses: new Set(selectedValues("#statusFilter")),
    institution: $("#institutionSearch").value.trim().toLocaleLowerCase("ja"),
    campaign: $("#campaignSearch").value.trim().toLocaleLowerCase("ja"),
    term: $("#termSearch").value.trim().toLocaleLowerCase("ja"),
    rate: $("#rateSearch").value.trim().toLocaleLowerCase("ja"),
    startFrom: $("#startFrom").value,
    startTo: $("#startTo").value,
    endFrom: $("#endFrom").value,
    endTo: $("#endTo").value,
    maturityYear: Number($("#maturityYearFilter").value) || null,
    review: $("#reviewFilter").value
  };

  state.filtered = state.records.filter((r) => {
    if (state.latestOnly && !r._latestUpdateType) return false;
    if (f.regions.size && !f.regions.has(r.region)) return false;
    if (f.prefectures.size && !f.prefectures.has(r.prefecture)) return false;
    if (f.institutionTypes.size && !f.institutionTypes.has(r.institution_type)) return false;
    if (f.productTypes.size && !f.productTypes.has(r.product_type)) return false;
    if (f.statuses.size && !f.statuses.has(r.status)) return false;
    if (f.institution && !r._searchInstitution.includes(f.institution)) return false;
    if (f.campaign && !r._searchCampaign.includes(f.campaign)) return false;
    if (state.timelineExactTermKey && r._analyticsTermKey !== state.timelineExactTermKey) return false;
    if (f.term && !r._searchTerm.includes(f.term)) return false;
    if (f.rate && !r._searchRate.includes(f.rate)) return false;
    if (state.quickDateRange) {
      const { from } = state.quickDateRange;
      // 指定年の1月1日以降に開始したキャンペーンを抽出。終了日は条件に使用しない。
      if (!r.campaign_start_date || r.campaign_start_date < from) return false;
    } else {
      if (f.startFrom && (!r.campaign_start_date || r.campaign_start_date < f.startFrom)) return false;
      if (f.startTo && (!r.campaign_start_date || r.campaign_start_date > f.startTo)) return false;
      if (f.endFrom && (!r.campaign_end_date || r.campaign_end_date < f.endFrom)) return false;
      if (f.endTo && (!r.campaign_end_date || r.campaign_end_date > f.endTo)) return false;
    }
    if (f.maturityYear && !r._maturityYears.includes(f.maturityYear)) return false;
    if (f.review === "yes" && (r.review_required === false || !r.review_notes.trim())) return false;
    if (f.review === "no" && r.review_required !== false && r.review_notes.trim()) return false;
    return true;
  });

  state.tablePage = 1;
  state.ganttPage = 1;
  state.dateIssuePage = 1;
  state.focusKey = null;
  renderAll();
}

function renderAll() {
  if (state.activeView === "timeline") renderTimelineView();
}

function renderStats() {
  const records = state.filtered;
  const institutions = new Set(records.map((r) => r.institution_name).filter(Boolean)).size;
  const campaigns = new Set(records.map((r) => r._campaignKey)).size;
  const counts = {"開催中":0,"開催予定":0,"終了済み":0,"要確認":0};
  records.forEach((r) => { counts[r.status] = (counts[r.status] || 0) + 1; });
  $("#statInstitutions").textContent = fmt(institutions);
  $("#statCampaigns").textContent = fmt(campaigns);
  $("#statRecords").textContent = fmt(records.length);
  $("#statActive").textContent = fmt(counts["開催中"]);
  $("#statScheduled").textContent = fmt(counts["開催予定"]);
  $("#statEnded").textContent = fmt(counts["終了済み"]);
  $("#statReview").textContent = fmt(counts["要確認"]);
  const maturityYear = $("#maturityYearFilter").value;
  const quickRange = state.quickDateRange ? ` / ${state.quickDateLabel} ${state.quickDateRange.from}以降` : "";
  const latestLabel = state.latestOnly ? " / 今回の更新のみ" : "";
  $("#filterSummary").textContent = `全${fmt(state.records.length)}件中 ${fmt(records.length)}件を表示${latestLabel}${maturityYear ? ` / 想定満期 ${maturityYear}年` : ""}${quickRange}`;
}

function buildGanttGroups() {
  const map = new Map();
  state.filtered.forEach((r) => {
    if (!map.has(r._groupKey)) {
      map.set(r._groupKey, {
        key: r._groupKey,
        institution: r.institution_name,
        prefecture: r.prefecture,
        institutionType: r.institution_type,
        productType: r.product_type,
        campaign: r.campaign_name,
        start: r.campaign_start_date,
        end: r.campaign_end_date,
        status: r.status,
        reviewNotes: new Set(),
        variants: []
      });
    }
    const g = map.get(r._groupKey);
    if (r.review_notes) g.reviewNotes.add(r.review_notes);
    g.variants.push(r);
  });
  return [...map.values()].sort((a,b) => a.institution.localeCompare(b.institution,"ja") || text(b.start).localeCompare(text(a.start)) || a.campaign.localeCompare(b.campaign,"ja"));
}

function dateIssueReason(r) {
  if (r.history_only === true || r.review_required === false) return "";
  const start = parseIso(r.campaign_start_date);
  const end = parseIso(r.campaign_end_date);
  const reasons = [];
  if (!start) reasons.push("開始日不明");
  if (!end) reasons.push("終了日未設定・不明");
  if (start && end && end < start) reasons.push("終了日が開始日より前");
  if (/日付不整合|日付要確認|開始日.*不明|終了日.*不明|終了日未設定|終了日が開始日|開始日が終了日|期間.*不整合/.test(r.review_notes)) reasons.push("日付関連の要確認事項あり");
  return [...new Set(reasons)].join("／");
}

function renderGantt() {
  const groups = buildGanttGroups();
  const institutionMap = new Map();
  groups.forEach((g) => {
    if (!institutionMap.has(g.institution)) institutionMap.set(g.institution, []);
    institutionMap.get(g.institution).push(g);
  });
  const institutions = [...institutionMap.keys()].sort((a,b) => a.localeCompare(b,"ja"));
  const totalPages = Math.max(1, Math.ceil(institutions.length / state.ganttPageSize));
  state.ganttPage = Math.min(Math.max(1, state.ganttPage), totalPages);
  const startIndex = (state.ganttPage - 1) * state.ganttPageSize;
  const pageInstitutions = institutions.slice(startIndex, startIndex + state.ganttPageSize);
  const pageGroups = pageInstitutions.flatMap((name) => institutionMap.get(name));
  const validStarts = groups.map((g) => parseIso(g.start)).filter(Boolean);
  const validEnds = groups.map((g) => parseIso(g.end)).filter(Boolean);

  $("#ganttPageInfo").textContent = institutions.length ? `${fmt(startIndex + 1)}～${fmt(Math.min(startIndex + state.ganttPageSize, institutions.length))} / ${fmt(institutions.length)}金融機関（${state.ganttPage}/${totalPages}ページ）` : "0金融機関";
  $("#ganttPrev").disabled = state.ganttPage <= 1;
  $("#ganttNext").disabled = state.ganttPage >= totalPages;
  $("#ganttInfo").textContent = `絞り込み結果を、金融機関単位でページ分割して描画しています。現在のページ: ${fmt(pageGroups.length)}本のバー候補。`;

  if (!institutions.length || !validStarts.length) {
    $("#gantt").innerHTML = `<div class="gantt-empty">表示できる日付付きキャンペーンがありません。「日付要確認」を確認してください。</div>`;
    return;
  }

  let minDate = new Date(Math.min(...validStarts.map(Number)));
  let maxDate = validEnds.length ? new Date(Math.max(...validEnds.map(Number))) : new Date();
  const today = parseIso(TODAY_ISO);
  const openEnd = groups.some((g) => parseIso(g.start) && !parseIso(g.end));
  if (openEnd) {
    const extension = new Date(today.getTime() + 90 * dayMs);
    if (extension > maxDate) maxDate = extension;
  }
  if (maxDate <= minDate) maxDate = new Date(minDate.getTime() + 30 * dayMs);
  minDate = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
  maxDate = new Date(maxDate.getFullYear(), maxDate.getMonth() + 1, 1);
  const spanDays = Math.max(1, (maxDate - minDate) / dayMs);
  const months = Math.max(1, Math.round(spanDays / 30.44));
  const tickStep = months <= 24 ? 1 : months <= 72 ? 3 : months <= 180 ? 12 : 24;
  const minChartWidth = isCompactViewport() ? 760 : 1100;
  const monthScale = isCompactViewport() ? (months <= 36 ? 38 : months <= 120 ? 18 : 10) : (months <= 36 ? 54 : months <= 120 ? 24 : 12);
  const chartWidth = Math.min(4200, Math.max(minChartWidth, months * monthScale));

  const ticks = [];
  let cursor = new Date(minDate);
  while (cursor <= maxDate) {
    const monthOffset = (cursor.getFullYear() - minDate.getFullYear()) * 12 + cursor.getMonth() - minDate.getMonth();
    if (monthOffset % tickStep === 0) {
      const left = ((cursor - minDate) / dayMs) / spanDays * 100;
      const label = tickStep < 12 ? `${cursor.getFullYear()}/${String(cursor.getMonth()+1).padStart(2,"0")}` : `${cursor.getFullYear()}年`;
      ticks.push(`<span class="gantt-tick" style="left:${left.toFixed(4)}%">${label}</span>`);
    }
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }

  const html = [];
  html.push(`<div class="gantt-axis"><div class="gantt-axis-label">金融機関 / キャンペーン</div><div class="gantt-axis-time" style="width:${chartWidth}px">${ticks.join("")}</div></div>`);

  pageInstitutions.forEach((institution) => {
    const instGroups = institutionMap.get(institution);
    const first = instGroups[0];
    html.push(`<section class="institution-group"><div class="institution-title"><button type="button" class="institution-name institution-detail-trigger" data-institution="${esc(institution)}" title="${esc(institution)}の詳細・金利履歴を表示">${esc(institution || "（金融機関名なし）")}<span aria-hidden="true"> ›</span></button><div class="institution-meta">${esc(first.prefecture)} / ${esc(first.institutionType)} ・ ${fmt(instGroups.length)}期間</div></div>`);
    instGroups.forEach((g) => {
      const start = parseIso(g.start);
      const end = parseIso(g.end);
      let barHtml = "";
      if (start) {
        const anomaly = end && end < start;
        const effectiveEnd = !end ? maxDate : anomaly ? start : end;
        let left = (start - minDate) / dayMs / spanDays * 100;
        let width = (effectiveEnd - start) / dayMs / spanDays * 100;
        left = Math.max(0, Math.min(100, left));
        width = anomaly ? 0.45 : Math.max(.35, Math.min(100 - left, width));
        const classes = ["gantt-bar", statusClass(g.status)];
        if (!end) classes.push("open-ended");
        if (anomaly) classes.push("date-anomaly");
        barHtml = `<button type="button" class="${classes.join(" ")}" style="left:${left.toFixed(4)}%;width:${width.toFixed(4)}%" data-group-key="${esc(g.key)}" aria-label="${esc(g.institution)} ${esc(g.campaign)}">${anomaly ? "" : esc(g.campaign)}</button>`;
      }
      html.push(`<div class="gantt-row"><div class="gantt-label" title="${esc(g.campaign)}">${esc(g.campaign)} <span class="muted">${esc(g.productType)}</span></div><div class="timeline" style="width:${chartWidth}px">${barHtml}</div></div>`);
    });
    html.push("</section>");
  });
  $("#gantt").innerHTML = html.join("");
  $("#gantt").querySelectorAll(".gantt-bar").forEach((bar) => {
    const group = groups.find((g) => g.key === bar.dataset.groupKey);
    bar.addEventListener("mouseenter", (e) => showTooltip(e, group));
    bar.addEventListener("mousemove", moveTooltip);
    bar.addEventListener("mouseleave", hideTooltip);
    bar.addEventListener("focus", (e) => showTooltip(e, group));
    bar.addEventListener("blur", hideTooltip);
    bar.addEventListener("click", () => focusGroup(group));
  });
}

function summarizeUnique(values, limit = 8) {
  const unique = [...new Set(values.map(text).filter(Boolean))];
  if (unique.length <= limit) return unique.join(" / ");
  return `${unique.slice(0, limit).join(" / ")} ほか${unique.length - limit}件`;
}
function showTooltip(event, group) {
  if (!group) return;
  const rows = group.variants;
  const notes = [...group.reviewNotes].join(" / ");
  const tooltip = $("#tooltip");
  const entries = [
    ["金融機関名", group.institution], ["都道府県", group.prefecture], ["金融機関種別", group.institutionType],
    ["商品区分", group.productType], ["キャンペーン名", group.campaign], ["開始日", group.start || "不明"],
    ["終了日", group.end || "未設定"], ["年限", summarizeUnique(rows.map((r) => r.term))],
    ["想定満期", summarizeUnique(rows.map((r) => r.estimated_maturity_period || "推定不可"))],
    ["金利", summarizeUnique(rows.map((r) => r.interest_rate))], ["金利条件", summarizeUnique(rows.map((r) => r.rate_condition))],
    ["対象者・条件", summarizeUnique(rows.map((r) => r.eligibility_conditions), 4)], ["預入金額", summarizeUnique(rows.map((r) => r.deposit_amount), 4)],
    ["開催状況", group.status], ["要確認事項", notes || "なし"]
  ];
  tooltip.innerHTML = `<strong>${esc(group.campaign)}</strong><div class="tooltip-grid">${entries.map(([k,v]) => `<span class="tooltip-key">${esc(k)}</span><span>${esc(v || "—")}</span>`).join("")}</div>`;
  tooltip.style.display = "block";
  moveTooltip(event);
}
function moveTooltip(event) {
  const tooltip = $("#tooltip");
  if (tooltip.style.display !== "block") return;
  const x = event.clientX ?? 20;
  const y = event.clientY ?? 20;
  const gap = 14;
  const rect = tooltip.getBoundingClientRect();
  tooltip.style.left = `${Math.max(8, Math.min(window.innerWidth - rect.width - 8, x + gap))}px`;
  tooltip.style.top = `${Math.max(8, Math.min(window.innerHeight - rect.height - 8, y + gap))}px`;
}
function hideTooltip() { $("#tooltip").style.display = "none"; }

function focusGroup(group) {
  state.focusKey = group.key;
  state.tablePage = 1;
  $("#focusText").textContent = `ガント選択: ${group.institution} / ${group.campaign}（${group.start || "開始日不明"} ～ ${group.end || "終了日未設定"}）`;
  $("#focusBanner").classList.remove("hidden");
  renderTable();
  $("#tablePanel").scrollIntoView({ behavior: "smooth", block: "start" });
}
function clearFocus() {
  state.focusKey = null;
  state.tablePage = 1;
  $("#focusBanner").classList.add("hidden");
  renderTable();
}

function scheduleDailyStatusRefresh() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2);
  window.setTimeout(() => {
    TODAY_ISO = localIso(new Date());
    state.records.forEach((record) => {
      record.status = effectiveStatus({...record, status: record._sourceStatus});
      record._statusDerived = record.status !== record._sourceStatus;
    });
    applyFilters();
    state.analyticsRendered = false;
    state.heatmapRendered = false;
    if (state.activeView === "analytics") renderRateAnalytics();
    if (state.activeView === "heatmap") renderPrefectureHeatmap();
    scheduleDailyStatusRefresh();
  }, Math.max(1000, next - now));
}

function isDateIssue(r) { return Boolean(dateIssueReason(r)); }
function renderDateIssues() {
  const issues = state.filtered.filter(isDateIssue);
  const totalPages = Math.max(1, Math.ceil(issues.length / DATE_ISSUE_PAGE_SIZE));
  state.dateIssuePage = Math.min(Math.max(1, state.dateIssuePage), totalPages);
  const start = (state.dateIssuePage - 1) * DATE_ISSUE_PAGE_SIZE;
  const page = issues.slice(start, start + DATE_ISSUE_PAGE_SIZE);
  $("#dateIssueCount").textContent = `${fmt(issues.length)}件`;
  $("#dateIssuePageInfo").textContent = issues.length ? `${fmt(start + 1)}～${fmt(Math.min(start + DATE_ISSUE_PAGE_SIZE, issues.length))} / ${fmt(issues.length)}件（${state.dateIssuePage}/${totalPages}ページ）` : "0件";
  $("#dateIssuePrev").disabled = state.dateIssuePage <= 1;
  $("#dateIssueNext").disabled = state.dateIssuePage >= totalPages;
  $("#dateIssueBody").innerHTML = page.length ? page.map((r) => `<tr>
    <td data-label="金融機関名">${esc(r.institution_name)}</td><td data-label="キャンペーン名">${esc(r.campaign_name)}</td><td data-label="開始日">${esc(r.campaign_start_date || "不明")}</td><td data-label="終了日">${esc(r.campaign_end_date || "未設定")}</td>
    <td data-label="開催状況"><span class="tag ${statusClass(r.status)}">${esc(r.status || "要確認")}</span></td><td data-label="要確認事項" class="review-text">${esc([dateIssueReason(r), r.review_notes].filter(Boolean).join(" / "))}</td>
  </tr>`).join("") : `<tr class="empty-row"><td colspan="6" class="table-empty">日付要確認データはありません。</td></tr>`;
}

function sortedRecords(records) {
  const dir = state.sortDir === "asc" ? 1 : -1;
  return [...records].sort((a,b) => {
    const av = text(a[state.sortKey]);
    const bv = text(b[state.sortKey]);
    return (av.localeCompare(bv, "ja", { numeric: true, sensitivity: "base" }) || a._index - b._index) * dir;
  });
}
function changeSort(key) {
  if (state.sortKey === key) state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
  else { state.sortKey = key; state.sortDir = "asc"; }
  state.tablePage = 1;
  syncMobileSortControls();
  renderTable();
}
function renderTable() {
  syncMobileSortControls();
  const base = state.focusKey ? state.filtered.filter((r) => r._groupKey === state.focusKey) : state.filtered;
  const records = sortedRecords(base);
  const totalPages = Math.max(1, Math.ceil(records.length / state.tablePageSize));
  state.tablePage = Math.min(Math.max(1, state.tablePage), totalPages);
  const start = (state.tablePage - 1) * state.tablePageSize;
  const page = records.slice(start, start + state.tablePageSize);
  $("#tablePageInfo").textContent = records.length ? `${fmt(start + 1)}～${fmt(Math.min(start + state.tablePageSize, records.length))} / ${fmt(records.length)}件（${state.tablePage}/${totalPages}ページ）` : "0件";
  $("#tablePrev").disabled = state.tablePage <= 1;
  $("#tableNext").disabled = state.tablePage >= totalPages;
  if (!state.focusKey) $("#focusBanner").classList.add("hidden");
  $$("#detailTable th[data-sort]").forEach((th) => {
    th.classList.toggle("sort-asc", th.dataset.sort === state.sortKey && state.sortDir === "asc");
    th.classList.toggle("sort-desc", th.dataset.sort === state.sortKey && state.sortDir === "desc");
  });
  $("#detailBody").innerHTML = page.length ? page.map(detailRowHtml).join("") : `<tr class="empty-row"><td colspan="17" class="table-empty">条件に一致する明細がありません。</td></tr>`;
}
function detailRowHtml(r) {
  const url = r.product_url ? `<a class="url-link" href="${esc(r.product_url)}" target="_blank" rel="noopener noreferrer">開く ↗</a>` : "—";
  return `<tr>
    <td data-label="地域">${esc(r.region)}</td><td data-label="都道府県">${esc(r.prefecture)}</td><td data-label="金融機関名"><button type="button" class="institution-table-link institution-detail-trigger" data-institution="${esc(r.institution_name)}">${esc(r.institution_name)}</button></td><td data-label="金融機関種別">${esc(r.institution_type)}</td><td data-label="商品区分">${esc(r.product_type)}</td>
    <td data-label="キャンペーン名">${esc(r.campaign_name)}</td><td data-label="開始日">${esc(r.campaign_start_date || "不明")}</td><td data-label="終了日">${esc(r.campaign_end_date || "未設定")}</td><td data-label="預入期間・年限">${esc(r.term)}</td>
    <td data-label="想定満期期間" class="maturity-text ${r.estimated_maturity_period ? "" : "unavailable"}" title="${esc(r.maturity_estimation_note)}">${esc(r.estimated_maturity_period || "推定不可")}</td>
    <td data-label="預金金利" class="rate">${esc(r.interest_rate)}</td><td data-label="金利条件">${esc(r.rate_condition)}</td><td data-label="対象者・条件">${esc(r.eligibility_conditions)}</td><td data-label="預入金額">${esc(r.deposit_amount)}</td>
    <td data-label="開催状況"><span class="tag ${statusClass(r.status)}">${esc(r.status || "要確認")}</span></td><td data-label="要確認事項" class="review-text">${esc(r.review_notes)}</td><td data-label="商品URL">${url}</td>
  </tr>`;
}

function showWarning(message) {
  $("#warningPanel").textContent = message;
  $("#warningPanel").classList.remove("hidden");
}
function showFatalError(message) {
  $("#errorPanel").textContent = message;
  $("#errorPanel").classList.remove("hidden");
  $("#loadStatus").textContent = "データ読込エラー";
  $("#loadStatus").classList.add("error");
  $("#app").setAttribute("aria-busy", "false");
  ["#gantt","#detailBody","#dateIssueBody","#analyticsResults","#heatmapRanking","#heatmapPrefectureDetail","#onlineBankResults"].forEach((id) => { const el = $(id); if (el) el.innerHTML = ""; });
}

document.addEventListener("DOMContentLoaded", loadData);
