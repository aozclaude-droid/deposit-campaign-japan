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


const APP_VERSION = "2026.12.18.10";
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
const DATA_URL = "campaign_all.json?v=20261204-6";
const BASE_RATE_HISTORY_URL = "r1_data/base_rate_history.json?v=20261203-5";
let baseRateViewPromise;
function ensureBaseRateView() {
  if (!baseRateViewPromise) baseRateViewPromise = window.DepositData.historyView().then(rows => {
    state.baseRateHistory = filterSupersededBaseRateRowsV20261119(rows);
    document.dispatchEvent(new Event('deposit-base-view-ready'));
    return state.baseRateHistory;
  }).catch(error => { baseRateViewPromise = null; throw error; });
  return baseRateViewPromise;
}
const LATEST_UPDATE = {
  "publishedOn": "2026-12-18",
  "label": "2026年12月15日 全国巡回・追加照査（12月18日反映）",
  "expectedTotalRecords": 22480,
  "addedStartIndex": 20854,
  "addedCount": 1563,
  "updatedCount": 636,
  "movedToBaseHistoryCount": 0,
  "ordinaryCampaignRetainedCount": 107,
  "ordinaryBaseAddedCount": 7037,
  "baseHistoryTotalCount": 67467,
  "reviewedInstitutionCount": 1017,
  "withheldInstitutionCount": 0,
  "segmentLabel": "全国のキャンペーン・普通預金・通常定期",
  "segmentMetricLabel": "巡回対象の金融機関",
  "primaryMetricLabel": "追加・改定・履歴補完",
  "leadText": "12月15日の全国差分巡回で確認したキャンペーン等1,563条件、通常金利7,037観測を、追加照査の確定分まで累計で反映しています。新商品の件数や金利改定件数とは区別しています。",
  "compactText": "今回取得した公式資料で、金利・年限・対象条件を照合できた新規・更新情報を反映。通常金利とキャンペーン、現在値と過去履歴を分けて保持しています。",
  "featuredInstitutions": [
    "JA多野藤岡",
    "JA北宗谷",
    "JA大阪中河内",
    "JA北大阪",
    "JA堺市",
    "JA大阪北部",
    "JA十和田おいらせ",
    "JA南彩",
    "JA南アルプス市",
    "JA佐渡",
    "JA兵庫みらい",
    "JA八戸"
  ],
  "ordinaryAddedInstitutions": [
    "JA大阪中河内",
    "JA南彩",
    "JA大阪北部",
    "JA北大阪"
  ],
  "updatedRecordIndexes": [
    0,
    59,
    60,
    90,
    91,
    92,
    96,
    97,
    98,
    99,
    125,
    469,
    470,
    856,
    857,
    858,
    859,
    860,
    861,
    1058,
    1059,
    1060,
    1061,
    1062,
    1160,
    1161,
    1325,
    1444,
    1445,
    1446,
    1958,
    1959,
    2102,
    2105,
    2131,
    2273,
    2274,
    2312,
    2313,
    2314,
    2532,
    2533,
    2534,
    2610,
    2611,
    2631,
    2632,
    2861,
    2862,
    2863,
    2864,
    2865,
    2866,
    2888,
    2889,
    3107,
    3283,
    3284,
    3373,
    3412,
    3413,
    3414,
    3415,
    3416,
    3417,
    3418,
    3419,
    3444,
    3454,
    4146,
    4147,
    4148,
    4149,
    4476,
    4477,
    4478,
    4479,
    4480,
    4589,
    4590,
    4591,
    4592,
    4593,
    4594,
    4595,
    4596,
    5001,
    5006,
    8113,
    8114,
    8115,
    8128,
    8316,
    8317,
    8564,
    8565,
    8566,
    8713,
    9014,
    9505,
    9506,
    9507,
    9508,
    9509,
    9510,
    9511,
    9512,
    9513,
    9514,
    9515,
    9516,
    9517,
    9518,
    9519,
    9520,
    9521,
    9522,
    9523,
    9524,
    9525,
    9526,
    9527,
    9528,
    9529,
    9530,
    9531,
    9532,
    9533,
    9534,
    9535,
    9536,
    9537,
    9538,
    9539,
    9540,
    9541,
    9542,
    9543,
    9544,
    9545,
    9546,
    9547,
    9548,
    9549,
    9550,
    9551,
    9552,
    9553,
    9554,
    9555,
    9556,
    9557,
    9558,
    9559,
    9560,
    9561,
    9562,
    9563,
    9564,
    9565,
    9566,
    9573,
    9574,
    9575,
    9576,
    9577,
    9578,
    9579,
    9586,
    9587,
    9588,
    9970,
    9979,
    9992,
    10229,
    10448,
    10537,
    10538,
    10846,
    10986,
    10987,
    10988,
    10989,
    11130,
    11131,
    11281,
    11340,
    11341,
    11342,
    11343,
    11544,
    11545,
    11546,
    11547,
    11548,
    11549,
    12110,
    12111,
    12237,
    12365,
    12489,
    12514,
    12515,
    12516,
    12954,
    13238,
    13239,
    13240,
    13241,
    13242,
    13243,
    13301,
    13302,
    13316,
    13317,
    13419,
    13420,
    13435,
    13436,
    13437,
    13487,
    13574,
    13575,
    13578,
    13906,
    13916,
    14041,
    14049,
    14050,
    14051,
    14052,
    14053,
    14197,
    14198,
    14199,
    14200,
    14663,
    14664,
    14665,
    14666,
    14667,
    14668,
    14669,
    14670,
    14671,
    14672,
    15343,
    15455,
    15456,
    15498,
    15499,
    15500,
    15501,
    16189,
    16514,
    16561,
    16562,
    16595,
    16624,
    16712,
    16713,
    16714,
    16715,
    16753,
    16780,
    16782,
    16821,
    16822,
    16823,
    16824,
    16839,
    16862,
    16866,
    16867,
    16868,
    16869,
    16870,
    16871,
    16872,
    16876,
    16904,
    16905,
    16906,
    16907,
    16908,
    16918,
    16919,
    16920,
    16921,
    16928,
    16929,
    16931,
    16932,
    16933,
    16936,
    16937,
    16938,
    16989,
    16990,
    17011,
    17015,
    17016,
    17017,
    17018,
    17020,
    17022,
    17028,
    17029,
    17030,
    17054,
    17061,
    17062,
    17072,
    17082,
    17083,
    17115,
    17169,
    17220,
    17221,
    17222,
    17223,
    17230,
    17231,
    17232,
    17294,
    17295,
    17338,
    17339,
    17340,
    17341,
    17342,
    17343,
    17344,
    17345,
    17416,
    17417,
    17418,
    17419,
    17420,
    17421,
    17422,
    17453,
    17454,
    17455,
    17460,
    17461,
    17473,
    17500,
    17503,
    17504,
    17505,
    17607,
    17608,
    17670,
    17671,
    17706,
    17707,
    17708,
    17730,
    17786,
    17835,
    17836,
    17856,
    17857,
    17858,
    17879,
    17880,
    17881,
    17882,
    17923,
    17942,
    17943,
    17944,
    17945,
    17960,
    17961,
    17996,
    17997,
    18001,
    18002,
    18011,
    18012,
    18013,
    18032,
    18033,
    18034,
    18035,
    18036,
    18037,
    18062,
    18063,
    18064,
    18110,
    18111,
    18112,
    18113,
    18153,
    18154,
    18155,
    18169,
    18170,
    18171,
    18172,
    18226,
    18330,
    18423,
    18424,
    18425,
    18426,
    18435,
    18464,
    18480,
    18481,
    18517,
    18518,
    18525,
    18526,
    18532,
    18540,
    18541,
    18544,
    18545,
    18546,
    18557,
    18558,
    18559,
    18560,
    18584,
    18585,
    18586,
    18587,
    18595,
    18607,
    18608,
    18609,
    18610,
    18611,
    18612,
    18613,
    18614,
    18644,
    18645,
    18646,
    18647,
    18652,
    18653,
    18654,
    18655,
    18667,
    18668,
    18669,
    18696,
    18697,
    18698,
    18699,
    18700,
    18701,
    18702,
    18703,
    18704,
    18705,
    18764,
    18765,
    18766,
    18767,
    18792,
    18793,
    18816,
    18817,
    18818,
    18819,
    18842,
    18843,
    18844,
    18860,
    18861,
    18862,
    18864,
    18865,
    18984,
    18985,
    19001,
    19002,
    19003,
    19006,
    19023,
    19024,
    19025,
    19026,
    19027,
    19028,
    19059,
    19060,
    19090,
    19091,
    19092,
    19093,
    19094,
    19095,
    19106,
    19124,
    19125,
    19156,
    19252,
    19401,
    19402,
    19403,
    19404,
    19426,
    19541,
    19542,
    19543,
    19558,
    19559,
    19623,
    19630,
    19631,
    19632,
    19639,
    19648,
    19649,
    19658,
    19659,
    19660,
    19676,
    19677,
    19678,
    19679,
    19680,
    19681,
    19682,
    19683,
    19684,
    19686,
    19715,
    19716,
    19717,
    19718,
    19719,
    19720,
    19722,
    19723,
    19768,
    19769,
    19770,
    19771,
    19772,
    19773,
    19775,
    19776,
    19809,
    19860,
    19861,
    19862,
    19863,
    19864,
    19865,
    19866,
    19867,
    19868,
    19934,
    19935,
    19964,
    19965,
    19966,
    19967,
    19968,
    19993,
    19994,
    19995,
    19996,
    19997,
    19998,
    20015,
    20016,
    20017,
    20018,
    20019,
    20020,
    20050,
    20051,
    20057,
    20058,
    20059,
    20091,
    20092,
    20093,
    20115,
    20116,
    20121,
    20304,
    20305,
    20306,
    20307,
    20308,
    20309,
    20316,
    20380,
    20384,
    20461,
    20465,
    20469,
    20473,
    20477,
    20519,
    20569,
    20570,
    20571,
    20572,
    20573,
    20574,
    20575,
    20576,
    20577,
    20578,
    20579,
    20580,
    20581,
    20582,
    20583,
    20591,
    20592,
    20593,
    20604,
    20605,
    20621,
    20627,
    20721,
    20724,
    20725,
    20726,
    20761,
    20802,
    20809,
    20849,
    20850
  ],
  "addedRecordIndexes": [
    20854,
    20855,
    20856,
    20857,
    20858,
    20859,
    20860,
    20861,
    20862,
    20863,
    20864,
    20865,
    20866,
    20867,
    20868,
    20869,
    20870,
    20871,
    20872,
    20873,
    20874,
    20875,
    20876,
    20877,
    20878,
    20879,
    20880,
    20881,
    20882,
    20883,
    20884,
    20885,
    20886,
    20887,
    20888,
    20889,
    20890,
    20891,
    20892,
    20893,
    20894,
    20895,
    20896,
    20897,
    20898,
    20899,
    20900,
    20901,
    20902,
    20903,
    20904,
    20905,
    20906,
    20907,
    20908,
    20909,
    20910,
    20911,
    20912,
    20913,
    20914,
    20915,
    20916,
    20917,
    20918,
    20919,
    20920,
    20921,
    20922,
    20923,
    20924,
    20925,
    20926,
    20927,
    20928,
    20929,
    20930,
    20931,
    20932,
    20933,
    20934,
    20935,
    20936,
    20937,
    20938,
    20939,
    20940,
    20941,
    20942,
    20943,
    20944,
    20945,
    20946,
    20947,
    20948,
    20949,
    20950,
    20951,
    20952,
    20953,
    20954,
    20955,
    20956,
    20957,
    20958,
    20959,
    20960,
    20961,
    20962,
    20963,
    20964,
    20965,
    20966,
    20967,
    20968,
    20969,
    20970,
    20971,
    20972,
    20973,
    20974,
    20975,
    20976,
    20977,
    20978,
    20979,
    20980,
    20981,
    20982,
    20983,
    20984,
    20985,
    20986,
    20987,
    20988,
    20989,
    20990,
    20991,
    20992,
    20993,
    20994,
    20995,
    20996,
    20997,
    20998,
    20999,
    21000,
    21001,
    21002,
    21003,
    21004,
    21005,
    21006,
    21007,
    21008,
    21009,
    21010,
    21011,
    21012,
    21013,
    21014,
    21015,
    21016,
    21017,
    21018,
    21019,
    21020,
    21021,
    21022,
    21023,
    21024,
    21025,
    21026,
    21027,
    21028,
    21029,
    21030,
    21031,
    21032,
    21033,
    21034,
    21035,
    21036,
    21037,
    21038,
    21039,
    21040,
    21041,
    21042,
    21043,
    21044,
    21045,
    21046,
    21047,
    21048,
    21049,
    21050,
    21051,
    21052,
    21053,
    21054,
    21055,
    21056,
    21057,
    21058,
    21059,
    21060,
    21061,
    21062,
    21063,
    21064,
    21065,
    21066,
    21067,
    21068,
    21069,
    21070,
    21071,
    21072,
    21073,
    21074,
    21075,
    21076,
    21077,
    21078,
    21079,
    21080,
    21081,
    21082,
    21083,
    21084,
    21085,
    21086,
    21087,
    21088,
    21089,
    21090,
    21091,
    21092,
    21093,
    21094,
    21095,
    21096,
    21097,
    21098,
    21099,
    21100,
    21101,
    21102,
    21103,
    21104,
    21105,
    21106,
    21107,
    21108,
    21109,
    21110,
    21111,
    21112,
    21113,
    21114,
    21115,
    21116,
    21117,
    21118,
    21119,
    21120,
    21121,
    21122,
    21123,
    21124,
    21125,
    21126,
    21127,
    21128,
    21129,
    21130,
    21131,
    21132,
    21133,
    21134,
    21135,
    21136,
    21137,
    21138,
    21139,
    21140,
    21141,
    21142,
    21143,
    21144,
    21145,
    21146,
    21147,
    21148,
    21149,
    21150,
    21151,
    21152,
    21153,
    21154,
    21155,
    21156,
    21157,
    21158,
    21159,
    21160,
    21161,
    21162,
    21163,
    21164,
    21165,
    21166,
    21167,
    21168,
    21169,
    21170,
    21171,
    21172,
    21173,
    21174,
    21175,
    21176,
    21177,
    21178,
    21179,
    21180,
    21181,
    21182,
    21183,
    21184,
    21185,
    21186,
    21187,
    21188,
    21189,
    21190,
    21191,
    21192,
    21193,
    21194,
    21195,
    21196,
    21197,
    21198,
    21199,
    21200,
    21201,
    21202,
    21203,
    21204,
    21205,
    21206,
    21207,
    21208,
    21209,
    21210,
    21211,
    21212,
    21213,
    21214,
    21215,
    21216,
    21217,
    21218,
    21219,
    21220,
    21221,
    21222,
    21223,
    21224,
    21225,
    21226,
    21227,
    21228,
    21229,
    21230,
    21231,
    21232,
    21233,
    21234,
    21235,
    21236,
    21237,
    21238,
    21239,
    21240,
    21241,
    21242,
    21243,
    21244,
    21245,
    21246,
    21247,
    21248,
    21249,
    21250,
    21251,
    21252,
    21253,
    21254,
    21255,
    21256,
    21257,
    21258,
    21259,
    21260,
    21261,
    21262,
    21263,
    21264,
    21265,
    21266,
    21267,
    21268,
    21269,
    21270,
    21271,
    21272,
    21273,
    21274,
    21275,
    21276,
    21277,
    21278,
    21279,
    21280,
    21281,
    21282,
    21283,
    21284,
    21285,
    21286,
    21287,
    21288,
    21289,
    21290,
    21291,
    21292,
    21293,
    21294,
    21295,
    21296,
    21297,
    21298,
    21299,
    21300,
    21301,
    21302,
    21303,
    21304,
    21305,
    21306,
    21307,
    21308,
    21309,
    21310,
    21311,
    21312,
    21313,
    21314,
    21315,
    21316,
    21317,
    21318,
    21319,
    21320,
    21321,
    21322,
    21323,
    21324,
    21325,
    21326,
    21327,
    21328,
    21329,
    21330,
    21331,
    21332,
    21333,
    21334,
    21335,
    21336,
    21337,
    21338,
    21339,
    21340,
    21341,
    21342,
    21343,
    21344,
    21345,
    21346,
    21347,
    21348,
    21349,
    21350,
    21351,
    21352,
    21353,
    21354,
    21355,
    21356,
    21357,
    21358,
    21359,
    21360,
    21361,
    21362,
    21363,
    21364,
    21365,
    21366,
    21367,
    21368,
    21369,
    21370,
    21371,
    21372,
    21373,
    21374,
    21375,
    21376,
    21377,
    21378,
    21379,
    21380,
    21381,
    21382,
    21383,
    21384,
    21385,
    21386,
    21387,
    21388,
    21389,
    21390,
    21391,
    21392,
    21393,
    21394,
    21395,
    21396,
    21397,
    21398,
    21399,
    21400,
    21401,
    21402,
    21403,
    21404,
    21405,
    21406,
    21407,
    21408,
    21409,
    21410,
    21411,
    21412,
    21413,
    21414,
    21415,
    21416,
    21417,
    21418,
    21419,
    21420,
    21421,
    21422,
    21423,
    21424,
    21425,
    21426,
    21427,
    21428,
    21429,
    21430,
    21431,
    21432,
    21433,
    21434,
    21435,
    21436,
    21437,
    21438,
    21439,
    21440,
    21441,
    21442,
    21443,
    21444,
    21445,
    21446,
    21447,
    21448,
    21449,
    21450,
    21451,
    21452,
    21453,
    21454,
    21455,
    21456,
    21457,
    21458,
    21459,
    21460,
    21461,
    21462,
    21463,
    21464,
    21465,
    21466,
    21467,
    21468,
    21469,
    21470,
    21471,
    21472,
    21473,
    21474,
    21475,
    21476,
    21477,
    21478,
    21479,
    21480,
    21481,
    21482,
    21483,
    21484,
    21485,
    21486,
    21487,
    21488,
    21489,
    21490,
    21491,
    21492,
    21493,
    21494,
    21495,
    21496,
    21497,
    21498,
    21499,
    21500,
    21501,
    21502,
    21503,
    21504,
    21505,
    21506,
    21507,
    21508,
    21509,
    21510,
    21511,
    21512,
    21513,
    21514,
    21515,
    21516,
    21517,
    21518,
    21519,
    21520,
    21521,
    21522,
    21523,
    21524,
    21525,
    21526,
    21527,
    21528,
    21529,
    21530,
    21531,
    21532,
    21533,
    21534,
    21535,
    21536,
    21537,
    21538,
    21539,
    21540,
    21541,
    21542,
    21543,
    21544,
    21545,
    21546,
    21547,
    21548,
    21549,
    21550,
    21551,
    21552,
    21553,
    21554,
    21555,
    21556,
    21557,
    21558,
    21559,
    21560,
    21561,
    21562,
    21563,
    21564,
    21565,
    21566,
    21567,
    21568,
    21569,
    21570,
    21571,
    21572,
    21573,
    21574,
    21575,
    21576,
    21577,
    21578,
    21579,
    21580,
    21581,
    21582,
    21583,
    21584,
    21585,
    21586,
    21587,
    21588,
    21589,
    21590,
    21591,
    21592,
    21593,
    21594,
    21595,
    21596,
    21597,
    21598,
    21599,
    21600,
    21601,
    21602,
    21603,
    21604,
    21605,
    21606,
    21607,
    21608,
    21609,
    21610,
    21611,
    21612,
    21613,
    21614,
    21615,
    21616,
    21617,
    21618,
    21619,
    21620,
    21621,
    21622,
    21623,
    21624,
    21625,
    21626,
    21627,
    21628,
    21629,
    21630,
    21631,
    21632,
    21633,
    21634,
    21635,
    21636,
    21637,
    21638,
    21639,
    21640,
    21641,
    21642,
    21643,
    21644,
    21645,
    21646,
    21647,
    21648,
    21649,
    21650,
    21651,
    21652,
    21653,
    21654,
    21655,
    21656,
    21657,
    21658,
    21659,
    21660,
    21661,
    21662,
    21663,
    21664,
    21665,
    21666,
    21667,
    21668,
    21669,
    21670,
    21671,
    21672,
    21673,
    21674,
    21675,
    21676,
    21677,
    21678,
    21679,
    21680,
    21681,
    21682,
    21683,
    21684,
    21685,
    21686,
    21687,
    21688,
    21689,
    21690,
    21691,
    21692,
    21693,
    21694,
    21695,
    21696,
    21697,
    21698,
    21699,
    21700,
    21701,
    21702,
    21703,
    21704,
    21705,
    21706,
    21707,
    21708,
    21709,
    21710,
    21711,
    21712,
    21713,
    21714,
    21715,
    21716,
    21717,
    21718,
    21719,
    21720,
    21721,
    21722,
    21723,
    21724,
    21725,
    21726,
    21727,
    21728,
    21729,
    21730,
    21731,
    21732,
    21733,
    21734,
    21735,
    21736,
    21737,
    21738,
    21739,
    21740,
    21741,
    21742,
    21743,
    21744,
    21745,
    21746,
    21747,
    21748,
    21749,
    21750,
    21751,
    21752,
    21753,
    21754,
    21755,
    21756,
    21757,
    21758,
    21759,
    21760,
    21761,
    21762,
    21763,
    21764,
    21765,
    21766,
    21767,
    21768,
    21769,
    21770,
    21771,
    21772,
    21773,
    21774,
    21775,
    21776,
    21777,
    21778,
    21779,
    21780,
    21781,
    21782,
    21783,
    21784,
    21785,
    21786,
    21787,
    21788,
    21789,
    21790,
    21791,
    21792,
    21793,
    21794,
    21795,
    21796,
    21797,
    21798,
    21799,
    21800,
    21801,
    21802,
    21803,
    21804,
    21805,
    21806,
    21807,
    21808,
    21809,
    21810,
    21811,
    21812,
    21813,
    21814,
    21815,
    21816,
    21817,
    21818,
    21819,
    21820,
    21821,
    21822,
    21823,
    21824,
    21825,
    21826,
    21827,
    21828,
    21829,
    21830,
    21831,
    21832,
    21833,
    21834,
    21835,
    21836,
    21837,
    21838,
    21839,
    21840,
    21841,
    21842,
    21843,
    21844,
    21845,
    21846,
    21847,
    21848,
    21849,
    21850,
    21851,
    21852,
    21853,
    21854,
    21855,
    21856,
    21857,
    21858,
    21859,
    21860,
    21861,
    21862,
    21863,
    21864,
    21865,
    21866,
    21867,
    21868,
    21869,
    21870,
    21871,
    21872,
    21873,
    21874,
    21875,
    21876,
    21877,
    21878,
    21879,
    21880,
    21881,
    21882,
    21883,
    21884,
    21885,
    21886,
    21887,
    21888,
    21889,
    21890,
    21891,
    21892,
    21893,
    21894,
    21895,
    21896,
    21897,
    21898,
    21899,
    21900,
    21901,
    21902,
    21903,
    21904,
    21905,
    21906,
    21907,
    21908,
    21909,
    21910,
    21911,
    21912,
    21913,
    21914,
    21915,
    21916,
    21917,
    21918,
    21919,
    21920,
    21921,
    21922,
    21923,
    21924,
    21925,
    21926,
    21927,
    21928,
    21929,
    21930,
    21931,
    21932,
    21933,
    21934,
    21935,
    21936,
    21937,
    21938,
    21939,
    21940,
    21941,
    21942,
    21943,
    21944,
    21945,
    21946,
    21947,
    21948,
    21949,
    21950,
    21951,
    21952,
    21953,
    21954,
    21955,
    21956,
    21957,
    21958,
    21959,
    21960,
    21961,
    21962,
    21963,
    21964,
    21965,
    21966,
    21967,
    21968,
    21969,
    21970,
    21971,
    21972,
    21973,
    21974,
    21975,
    21976,
    21977,
    21978,
    21979,
    21980,
    21981,
    21982,
    21983,
    21984,
    21985,
    21986,
    21987,
    21988,
    21989,
    21990,
    21991,
    21992,
    21993,
    21994,
    21995,
    21996,
    21997,
    21998,
    21999,
    22000,
    22001,
    22002,
    22003,
    22004,
    22005,
    22006,
    22007,
    22008,
    22009,
    22010,
    22011,
    22012,
    22013,
    22014,
    22015,
    22016,
    22017,
    22018,
    22019,
    22020,
    22021,
    22022,
    22023,
    22024,
    22025,
    22026,
    22027,
    22028,
    22029,
    22030,
    22031,
    22032,
    22033,
    22034,
    22035,
    22036,
    22037,
    22038,
    22039,
    22040,
    22041,
    22042,
    22043,
    22044,
    22045,
    22046,
    22047,
    22048,
    22049,
    22050,
    22051,
    22052,
    22053,
    22054,
    22055,
    22056,
    22057,
    22058,
    22059,
    22060,
    22061,
    22062,
    22063,
    22064,
    22065,
    22066,
    22067,
    22068,
    22069,
    22070,
    22071,
    22072,
    22073,
    22074,
    22075,
    22076,
    22077,
    22078,
    22079,
    22080,
    22081,
    22082,
    22083,
    22084,
    22085,
    22086,
    22087,
    22088,
    22089,
    22090,
    22091,
    22092,
    22093,
    22094,
    22095,
    22096,
    22097,
    22098,
    22099,
    22100,
    22101,
    22102,
    22103,
    22104,
    22105,
    22106,
    22107,
    22108,
    22109,
    22110,
    22111,
    22112,
    22113,
    22114,
    22115,
    22116,
    22117,
    22118,
    22119,
    22120,
    22121,
    22122,
    22123,
    22124,
    22125,
    22126,
    22127,
    22128,
    22129,
    22130,
    22131,
    22132,
    22133,
    22134,
    22135,
    22136,
    22137,
    22138,
    22139,
    22140,
    22141,
    22142,
    22143,
    22144,
    22145,
    22146,
    22147,
    22148,
    22149,
    22150,
    22151,
    22152,
    22153,
    22154,
    22155,
    22156,
    22157,
    22158,
    22159,
    22160,
    22161,
    22162,
    22163,
    22164,
    22165,
    22166,
    22167,
    22168,
    22169,
    22170,
    22171,
    22172,
    22173,
    22174,
    22175,
    22176,
    22177,
    22178,
    22179,
    22180,
    22181,
    22182,
    22183,
    22184,
    22185,
    22186,
    22187,
    22188,
    22189,
    22190,
    22191,
    22192,
    22193,
    22194,
    22195,
    22196,
    22197,
    22198,
    22199,
    22200,
    22201,
    22202,
    22203,
    22204,
    22205,
    22206,
    22207,
    22208,
    22209,
    22210,
    22211,
    22212,
    22213,
    22214,
    22215,
    22216,
    22217,
    22218,
    22219,
    22220,
    22221,
    22222,
    22223,
    22224,
    22225,
    22226,
    22227,
    22228,
    22229,
    22230,
    22231,
    22232,
    22233,
    22234,
    22235,
    22236,
    22237,
    22238,
    22239,
    22240,
    22241,
    22242,
    22243,
    22244,
    22245,
    22246,
    22247,
    22248,
    22249,
    22250,
    22251,
    22252,
    22253,
    22254,
    22255,
    22256,
    22257,
    22258,
    22259,
    22260,
    22261,
    22262,
    22263,
    22264,
    22265,
    22266,
    22267,
    22268,
    22269,
    22270,
    22271,
    22272,
    22273,
    22274,
    22275,
    22276,
    22277,
    22278,
    22279,
    22280,
    22281,
    22282,
    22283,
    22284,
    22285,
    22286,
    22287,
    22288,
    22289,
    22290,
    22291,
    22292,
    22293,
    22294,
    22295,
    22296,
    22297,
    22298,
    22299,
    22300,
    22301,
    22302,
    22303,
    22304,
    22305,
    22306,
    22307,
    22308,
    22309,
    22310,
    22311,
    22312,
    22313,
    22314,
    22315,
    22316,
    22317,
    22318,
    22319,
    22320,
    22321,
    22322,
    22323,
    22324,
    22325,
    22326,
    22327,
    22328,
    22329,
    22330,
    22331,
    22332,
    22333,
    22334,
    22335,
    22336,
    22337,
    22338,
    22339,
    22340,
    22341,
    22342,
    22343,
    22344,
    22345,
    22346,
    22347,
    22348,
    22349,
    22350,
    22351,
    22352,
    22353,
    22354,
    22355,
    22356,
    22357,
    22358,
    22359,
    22360,
    22361,
    22362,
    22363,
    22364,
    22365,
    22366,
    22367,
    22368,
    22369,
    22370,
    22371,
    22372,
    22436,
    22437,
    22438,
    22439,
    22440,
    22441,
    22442,
    22443,
    22444,
    22445,
    22446,
    22447,
    22448,
    22449,
    22450,
    22451,
    22452,
    22453,
    22454,
    22455,
    22456,
    22457,
    22458,
    22459,
    22460,
    22461,
    22462,
    22463,
    22464,
    22465,
    22466,
    22467,
    22468,
    22469,
    22470,
    22471,
    22472,
    22473,
    22474,
    22475,
    22476,
    22477,
    22478,
    22479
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

  document.dispatchEvent(new CustomEvent('deposit-view-change', {detail:{view:nextView}}));
  if (nextView !== "timeline") ensureBaseRateView().catch(error => showWarning(`通常金利データを読み込めません。再度画面を選択してください。${error.message}`));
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
  const fields = ["region","prefecture","institution_name","institution_type","product_type","campaign_name","campaign_start_date","rate_effective_from","rate_valid_to","rate_confirmed_from","rate_date_basis","term","interest_rate","applied_rate","standard_rate","maximum_rate","bonus_margin","tax_basis","achievement_state","currency","tiered_rate","amount_band","ranking_rate","rate_condition","eligibility_conditions","deposit_amount","product_url","status","review_notes","source_reviewed_on","maximum_rate_condition","existing_high_rate_reconfirmed","official_offer_end_date","institution_metadata_source","source_sha256","rate_risk_class","requires_investment_purchase","renewal_stage","ranking_eligible","source_document_id","campaign_planned_end_date","campaign_actual_end_date","campaign_end_reason","campaign_end_announcement_date","campaign_end_source_url","campaign_planned_end_source_url","campaign_end_source_sha256","campaign_closure_event_id","campaign_end_verified_on","campaign_end_confirmed_closed","campaign_closed_by_date","campaign_end_date_basis"];
  const normalized = { _index: index, history_only:record.history_only === true, preserve_historical_analytics:record.preserve_historical_analytics === true, review_required:record.review_required, record_classification:record.record_classification || "" };
  fields.forEach((f) => { normalized[f] = text(record[f]); });
  // Keep the exact user-confirmed evidence attached to the visible campaign.
  ["high_rate_source_authorization","official_source_conditions_verified","margin_rate","rate_formula","customer_type","individual_comparison_eligible","high_rate_user_confirmation","correction_basis","term_months","minimum_deposit_yen","maximum_deposit_yen"].forEach(k => { normalized[k] = record[k]; });
  normalized.region = canonicalRegion(normalized.region, normalized.prefecture);
  normalized.institution_type = canonicalInstitutionType(normalized.institution_type, normalized.institution_name);
  normalized.campaign_end_date = window.DepositCampaignLifecycle.effectiveEnd(record);
  // Official rate-version validity window. Raw recruitment dates remain in JSON.
  if (normalized.rate_effective_from || normalized.rate_valid_to) {
    normalized.original_campaign_start_date = normalized.campaign_start_date;
    normalized.original_campaign_end_date = normalized.campaign_end_date;
    if (/^\d{4}-\d{2}-\d{2}$/.test(normalized.rate_effective_from) && (!normalized.campaign_start_date || normalized.rate_effective_from > normalized.campaign_start_date)) normalized.campaign_start_date = normalized.rate_effective_from;
    if (/^\d{4}-\d{2}-\d{2}$/.test(normalized.rate_valid_to) && (!normalized.campaign_end_date || normalized.rate_valid_to < normalized.campaign_end_date)) normalized.campaign_end_date = normalized.rate_valid_to;
  }
  normalized.campaign_end_history = Array.isArray(record.campaign_end_history) ? record.campaign_end_history : [];
  normalized._temporal={};['campaign_start_date','campaign_end_date','status','rate_revision_date','period_version_replaced_on','source_revision_history','history_disposition_reason','announcement_date','publication_date'].forEach(k=>{if(record[k]!==undefined)normalized._temporal[k]=record[k];});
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
  // A verified structured result takes precedence over reparsing the displayed formula.
  if (window.OfficialDepositRateAuthorization?.accepts(normalized,Number(record.applied_rate))) {
    normalized._comparableRate = normalized._standardComparableRate = normalized._maximumComparableRate = Number(record.applied_rate);
    normalized._rateExclusionReason = "";
    normalized._rateSource = "公式資料の条件照合済み金利（算式・基礎金利の出典は明細に保持）";
  }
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
  const addedIndexes = Array.isArray(LATEST_UPDATE.addedRecordIndexes) ? new Set(LATEST_UPDATE.addedRecordIndexes) : null;
  const updatedKeys = new Set(LATEST_UPDATE.updatedRecordKeys);
  const updatedIndexes = Array.isArray(LATEST_UPDATE.updatedRecordIndexes) ? new Set(LATEST_UPDATE.updatedRecordIndexes) : null;
  state.records.forEach((record) => {
    record._latestUpdateType = "";
    if (addedIndexes ? addedIndexes.has(record._index) : record._index >= LATEST_UPDATE.addedStartIndex && record._index < expectedAddedEnd) {
      record._latestUpdateType = "added";
    } else if (updatedIndexes ? updatedIndexes.has(record._index) : updatedKeys.has(latestUpdateIdentity(record))) {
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
    <span>未収録履歴の追加 ${fmt(new Set(added.map(row => row.institution_name)).size)}金融機関・${fmt(new Set(added.map(row => row.source_document_id || [row.institution_name,row.campaign_name].join("|"))).size)}募集情報</span>
    <span>通常金利・常設優遇 ${fmt(LATEST_UPDATE.ordinaryBaseAddedCount || 0)}条件を収録</span>
    <span>対象金融機関：${(LATEST_UPDATE.featuredInstitutions || latestInstitutionItems.map(([institution]) => institution)).slice(0,5).map(esc).join("、")}${(LATEST_UPDATE.featuredInstitutions || []).length > 5 ? " ほか" : ""}</span>
  </div>`;

  const detailsToggle = $("#latestUpdateDetailsToggle");
  if (detailsToggle) detailsToggle.textContent = `今回反映した金融機関（${fmt(latestInstitutionItems.length)}先）を表示`;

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
    && updated.length === (Array.isArray(LATEST_UPDATE.updatedRecordIndexes) ? LATEST_UPDATE.updatedRecordIndexes.length : LATEST_UPDATE.updatedRecordKeys.length);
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
    const [response,eventsResponse] = await Promise.all([
      fetch(DATA_URL, { cache: "no-cache" }),
      fetch("r1_data/ordinary_campaign_events.json?v=20261120-4", { cache: "no-cache" })
    ]);
    if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
    if (!eventsResponse.ok) throw new Error("普通預金キャンペーン情報を読み込めません");
    let payload;
    try {
      payload = await response.json();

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
    $$(".heatmap-term-button").forEach((item) => {
      const active = item === button;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-pressed", active ? "true" : "false");
    });
    scheduleHeatmap();
  }));
  $("#heatmapProductFilter").addEventListener("change", () => {
    syncHeatmapTermControls();
    state.heatmapRendered = false;
    if (state.activeView === "heatmap") renderPrefectureHeatmap();
  });
  ["#heatmapInstitutionTypeFilter", "#heatmapStatusFilter", "#heatmapCampaignDateFrom", "#heatmapCampaignDateTo", "#heatmapRateBasis"].forEach((id) => $(id).addEventListener("change", () => {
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
    ["終了日（募集・適用）", rows.some(r=>r.campaign_end_date_basis==='ACTUAL_DATE_UNPUBLISHED') ? "実終了日未公表。バーは終了確認日までの上限を表示" : group.end || "未設定"],
    ["実際の募集終了日", summarizeUnique(rows.map(r=>r.campaign_actual_end_date)) || (rows.some(r=>r.campaign_end_date_basis==='ACTUAL_DATE_UNPUBLISHED') ? "未公表（終了を確認済み）" : "—")],
    ["終了確認日（実終了日ではありません）", summarizeUnique(rows.map(r=>r.campaign_closed_by_date)) || "—"],
    ["当初募集予定終了日", summarizeUnique(rows.map(r=>r.campaign_planned_end_date)) || "—"],
    ["終了理由", summarizeUnique(rows.map(r=>r.campaign_end_reason)) || "—"], ["年限", summarizeUnique(rows.map((r) => r.term))],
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
    <td data-label="金融機関名">${esc(r.institution_name)}</td><td data-label="キャンペーン名">${esc(r.campaign_name)}</td><td data-label="開始日">${esc(r.campaign_start_date || "不明")}</td><td data-label="終了日">${window.DepositCampaignLifecycle.endHtml(r)}</td>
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
    <td data-label="キャンペーン名">${esc(r.campaign_name)}</td><td data-label="開始日">${esc(r.campaign_start_date || "不明")}</td><td data-label="終了日">${window.DepositCampaignLifecycle.endHtml(r)}</td><td data-label="預入期間・年限">${esc(r.term)}</td>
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
