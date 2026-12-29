/* 17-language UI Internationalization for lumeread:
 * zh / zh-TW / en / ja / ko / vi / th / id / ms / tl / my / es / fr / de / pt / ru / ar + auto.
 * Never mutates book text, translations, dictionary glosses, or user notes.
 */
(function () {
  "use strict";
  const SUPPORTED = [
    "zh", "zh-TW", "en", "ja", "ko",
    "vi", "th", "id", "ms", "tl", "my",
    "es", "fr", "de", "pt", "ru", "ar",
  ];
  const HTML_LANG = {
    zh: "zh-CN", "zh-TW": "zh-TW", en: "en", ja: "ja", ko: "ko",
    vi: "vi", th: "th", id: "id", ms: "ms", tl: "fil", my: "my",
    es: "es", fr: "fr", de: "de", pt: "pt", ru: "ru", ar: "ar",
  };
  const UI_LANG_OPTIONS = [
    ["auto", "跟随系统 · System Auto"],
    ["zh", "中文 (简体)"],
    ["zh-TW", "繁體中文"],
    ["en", "English"],
    ["ja", "日本語"],
    ["ko", "한국어"],
    ["vi", "Tiếng Việt · 越南语"],
    ["th", "ไทย · 泰语"],
    ["id", "Bahasa Indonesia · 印尼语"],
    ["ms", "Bahasa Melayu · 马来语"],
    ["tl", "Filipino / Tagalog · 菲律宾语"],
    ["my", "မြန်မာဘာသာ · 缅甸语"],
    ["es", "Español · 西班牙语"],
    ["fr", "Français · 法语"],
    ["de", "Deutsch · 德语"],
    ["pt", "Português · 葡萄牙语"],
    ["ru", "Русский · 俄语"],
    ["ar", "العربية · 阿拉伯语"],
  ];

  // Primary 4-column table: zh -> [en, ja, ko, es]
  const DICT = {
    "书架": ["Shelf", "本棚", "서재", "Estantería"],
    "收藏": ["Saved", "保存", "저장", "Guardados"],
    "词单": ["Vocab", "単語帳", "단어장", "Vocabulario"],
    "设置": ["Settings", "設定", "설정", "Ajustes"],
    "关闭": ["Close", "閉じる", "닫기", "Cerrar"],
    "返回书架": ["Back to Shelf", "本棚に戻る", "서재로 돌아가기", "Volver a la estantería"],
    "搜索书架": ["Search Shelf", "本棚を検索", "서재 검색", "Buscar libros"],
    "阅读工具": ["Reading Tools", "読書ツール", "읽기 도구", "Herramientas de lectura"],
    "主导航": ["Navigation", "ナビゲーション", "내비게이션", "Navegación"],
    "正在阅读": ["Reading Now", "読書中", "읽는 중", "Leyendo ahora"],
    "在读书桌": ["Reading Desk", "読書デスク", "독서 책상", "Escritorio"],
    "书桌": ["Desk", "デスク", "책상", "Escritorio"],
    "平铺": ["Grid", "グリッド", "격자", "Cuadrícula"],
    "全部书籍": ["All Books", "すべての本", "모든 책", "Todos los libros"],
    "＋ 导入": ["+ Import", "＋ 追加", "＋ 가져오기", "+ Importar"],
    "＋ 导入书籍": ["+ Import Book", "＋ 本をインポート", "＋ 책 가져오기", "+ Importar libro"],
    "公版书源": ["Free Classics", "無料名作", "무료 고전", "Clásicos gratis"],
    "公版书源 · 免费 EPUB / TXT": ["Public Domain · Free EPUB / TXT", "パブリックドメイン · 無料 EPUB / TXT", "퍼블릭 도메인 · 무료 EPUB / TXT", "Dominio público · EPUB / TXT gratis"],
    "书桌尚空": ["Your desk is empty", "本棚が空です", "책상이 비어 있습니다", "Tu estantería está vacía"],
    "书架暂无书籍，请先导入 EPUB 或 TXT。": ["No books yet. Import an EPUB or TXT file to start reading.", "まだ本がありません。EPUB または TXT をインポートしてください。", "아직 책이 없습니다. EPUB 또는 TXT 파일을 가져오세요.", "Aún no hay libros. Importa un archivo EPUB o TXT para empezar."],
    "导入本地 EPUB 或 TXT 书籍，左右滑动切换在读书籍。": ["Import local EPUB or TXT books and swipe to switch between them.", "ローカルの EPUB / TXT を追加し、スワイプで本を切り替えられます。", "로컬 EPUB/TXT 책을 가져오고 좌우로 스와이프해 전환하세요.", "Importa libros EPUB o TXT locales y desliza para cambiar entre ellos."],
    "横向滑动切换书籍": ["Swipe horizontally to switch books", "横スワイプで本を切り替え", "좌우로 스와이프하여 책 전환", "Desliza horizontalmente para cambiar"],
    "开始阅读": ["Start Reading", "読み始める", "읽기 시작", "Empezar a leer"],
    "继续阅读": ["Continue Reading", "続きを読む", "계속 읽기", "Seguir leyendo"],
    "待翻开": ["Unread", "未読", "읽지 않음", "Sin leer"],
    "未开始": ["Not started", "未開始", "시작 전", "Sin empezar"],
    "删除书籍": ["Remove Book", "本を削除", "책 삭제", "Eliminar libro"],
    "删除": ["Delete", "削除", "삭제", "Eliminar"],
    "未找到匹配的书籍": ["No matching books found", "該当する本が見つかりません", "일치하는 책이 없습니다", "No se encontraron libros"],
    "输入书名、作者或章节名称": ["Search title, author, or chapter", "書名・著者・章名で検索", "책 제목, 저자 또는 챕터 검색", "Buscar título, autor o capítulo"],
    "快速查找本地书籍": ["Find local books", "ローカル書籍を検索", "로컬 책 검색", "Buscar libros locales"],
    "快速切换书籍": ["Switch Book", "本を切り替え", "책 전환", "Cambiar libro"],
    "访问官网": ["Visit Site", "公式サイト", "웹사이트 열기", "Visitar sitio"],
    "原文阅读": ["Read", "原文", "원문", "Lectura"],
    "双语学习": ["Bilingual", "対訳", "이중언어", "Bilingüe"],
    "沉浸听读": ["Listen", "聴読", "듣기", "Escuchar"],
    "目录": ["Contents", "目次", "목차", "Índice"],
    "章节目录": ["Table of Contents", "目次", "목차", "Índice"],
    "Aa 排版": ["Aa Layout", "Aa 表示", "Aa 서식", "Aa Formato"],
    "排版与外观": ["Typography & Appearance", "表示と外観", "서식 및 테마", "Tipografía y aspecto"],
    "排版与纸色": ["Layout & Paper", "レイアウトと紙色", "서식 및 용지", "Diseño y papel"],
    "♧ 书签": ["Bookmark", "しおり", "북마크", "Marcador"],
    "书签": ["Bookmarks", "しおり", "북마크", "Marcadores"],
    "搜索本书": ["Search Book", "本書を検索", "책 내 검색", "Buscar en libro"],
    "在书中寻找": ["Find in Book", "本書内を検索", "책에서 찾기", "Buscar en el libro"],
    "原文全文搜索": ["Full-text Search", "全文検索", "전문 검색", "Búsqueda de texto"],
    "更多操作": ["More", "その他", "더보기", "Más"],
    "朗读": ["Listen", "朗読", "듣기", "Leer en voz alta"],
    "暂停朗读": ["Pause", "一時停止", "일시정지", "Pausar"],
    "自动翻页": ["Auto-scroll", "自動めくり", "자동 넘김", "Autoavance"],
    "暂停翻页": ["Stop Auto", "自動停止", "자동 중지", "Detener"],
    "▶ 播放": ["▶ Play", "▶ 再生", "▶ 재생", "▶ Reproducir"],
    "Ⅱ 暂停": ["Ⅱ Pause", "Ⅱ 一時停止", "Ⅱ 일시정지", "Ⅱ Pausa"],
    "‹ 上一章": ["‹ Prev", "‹ 前の章", "‹ 이전 장", "‹ Anterior"],
    "下一章 ›": ["Next ›", "次の章 ›", "다음 장 ›", "Siguiente ›"],
    "上一页": ["Prev Page", "前のページ", "이전 페이지", "Pág. anterior"],
    "下一页": ["Next Page", "次のページ", "다음 페이지", "Pág. siguiente"],
    "— 全书完 —": ["— End of Book —", "— 完 —", "— 완결 —", "— Fin del libro —"],
    "↓ 继续下滑衔接下一章": ["↓ Scroll down for next chapter", "↓ スクロールで次の章へ", "↓ 아래로 스크롤해 다음 장 이어보기", "↓ Desliza para el siguiente capítulo"],
    "↑ 上拉进入下一章": ["↑ Pull up for next chapter", "↑ 上に引いて次の章へ", "↑ 위로 당겨 다음 장으로", "↑ Desliza hacia arriba para avanzar"],
    "↑ 继续上拉进入下一章": ["↑ Keep pulling for next chapter", "↑ さらに引いて次の章へ", "↑ 계속 당겨 다음 장으로", "↑ Sigue deslizando para avanzar"],
    "松手进入下一章": ["Release for next chapter", "離して次の章へ", "놓으면 다음 장으로 이동", "Suelta para pasar al capítulo"],
    "本章节没有可读文本": ["No readable text in this chapter", "この章に本文がありません", "이 장에 읽을 텍스트가 없습니다", "No hay texto en este capítulo"],
    "已经是开篇": ["Already at the first chapter", "最初の章です", "첫 번째 장입니다", "Ya estás en el primer capítulo"],
    "已到全书末尾": ["Reached the end of the book", "本の最後です", "책의 끝입니다", "Has llegado al final del libro"],
    "本书已读完": ["Book finished", "読了しました", "완독했습니다", "Libro terminado"],
    "纸色主题": ["Paper Theme", "紙色テーマ", "용지 테마", "Tema de papel"],
    "素纸白": ["Ivory Paper", "素紙白", "아이보리", "Papel marfil"],
    "古籍黄": ["Warm Parchment", "古書黄", "고서지", "Pergamino"],
    "竹青绿": ["Bamboo Mist", "竹青緑", "대나무빛", "Bambú suave"],
    "深橄榄": ["Deep Olive", "深オリーブ", "다크 올리브", "Oliva oscuro"],
    "字号": ["Font Size", "文字サイズ", "글자 크기", "Tamaño"],
    "小": ["S", "小", "작게", "P"],
    "标准": ["M", "標準", "보통", "M"],
    "适中": ["L", "中", "중간", "G"],
    "大": ["XL", "大", "크게", "XG"],
    "特大": ["XXL", "特大", "아주 크게", "2XL"],
    "行距": ["Line Height", "行間", "줄 간격", "Interlineado"],
    "紧凑": ["Tight", "狭い", "좁게", "Compacto"],
    "舒展": ["Relaxed", "広め", "여유", "Amplio"],
    "宽松": ["Loose", "ゆったり", "넓게", "Holgado"],
    "换章模式": ["Chapter Transition", "章の切り替え", "챕터 전환 방식", "Cambio de capítulo"],
    "无缝衔接": ["Seamless", "シームレス", "이어보기", "Continuo"],
    "上拉切章": ["Pull Up", "上スワイプ", "당겨 넘김", "Arrastrar"],
    "手动换章": ["Manual", "手動", "수동 전환", "Manual"],
    "原版书语言与译文": ["Book & Translation Language", "原書と翻訳の言語", "원서 및 번역 언어", "Idioma del libro y traducción"],
    "多语种互译": ["Multilingual", "多言語対応", "다국어 번역", "Multilingüe"],
    "原文语言": ["Source Language", "原文の言語", "원문 언어", "Idioma original"],
    "译文语言": ["Target Language", "翻訳先の言語", "번역 언어", "Idioma destino"],
    "互换原文与译文语种": ["Swap languages", "言語を入れ替え", "언어 맞바꾸기", "Intercambiar idiomas"],
    "更多排版与翻页选项": ["More Layout Options", "詳細な表示設定", "추가 서식 옵션", "Más opciones de diseño"],
    "阅读字体": ["Font Family", "フォント", "글꼴", "Tipografía"],
    "衬线 · Georgia": ["Serif · Georgia", "明朝 / セリフ · Georgia", "세리프 · Georgia", "Serif · Georgia"],
    "无衬线 · System": ["Sans-serif · System", "ゴシック · System", "산세리프 · System", "Sans-serif · Sistema"],
    "等宽 · Monospace": ["Monospace", "等幅 · Monospace", "고정폭 · Monospace", "Monoespaciada"],
    "阅读方式": ["Layout Mode", "ページ送り", "읽기 방식", "Modo de vista"],
    "连续滚动": ["Continuous Scroll", "連続スクロール", "연속 스크롤", "Desplazamiento continuo"],
    "连续滚动阅读": ["Continuous Scroll", "連続スクロール", "연속 스크롤", "Desplazamiento continuo"],
    "手动翻页": ["Paged", "ページめくり", "페이지 넘김", "Paginado"],
    "段落间距": ["Paragraph Spacing", "段落の間隔", "문단 간격", "Espacio entre párrafos"],
    "页边距": ["Page Margin", "余白", "여백", "Márgenes"],
    "背景底色": ["Background", "背景色", "배경색", "Fondo"],
    "文字颜色": ["Text Color", "文字色", "글자색", "Color de texto"],
    "自动翻页间隔（秒）": ["Auto-scroll interval (sec)", "自動めくり間隔（秒）", "자동 넘김 간격 (초)", "Intervalo autoavance (s)"],
    "完成": ["Done", "完了", "완료", "Listo"],
    "应用": ["Apply", "適用", "적용", "Aplicar"],
    "译": ["Tr", "訳", "번역", "Tr"],
    "逐句翻译": ["Translate Paragraph", "段落を翻訳", "문단 번역", "Traducir párrafo"],
    "重译": ["Retry", "再翻訳", "재번역", "Reintentar"],
    "↻ 重译": ["↻ Retry", "↻ 再翻訳", "↻ 재번역", "↻ Reintentar"],
    "编辑": ["Edit", "編集", "편집", "Editar"],
    "翻译整句": ["Translate Sentence", "文を翻訳", "문장 번역", "Traducir frase"],
    "整句翻译": ["Sentence Translation", "文の翻訳", "문장 번역", "Traducción de frase"],
    "＋ 生词本": ["+ Vocab", "＋ 単語帳", "＋ 단어장", "+ Vocabulario"],
    "✓ 生词本": ["✓ In Vocab", "✓ 登録済", "✓ 저장됨", "✓ Guardado"],
    "✎ 标记": ["✎ Mark", "✎ マーク", "✎ 표시", "✎ Marcar"],
    "样式：": ["Style:", "スタイル：", "스타일:", "Estilo:"],
    "颜色：": ["Color:", "色：", "색상:", "Color:"],
    "下划线": ["Underline", "下線", "밑줄", "Subrayado"],
    "底色": ["Highlight", "背景色", "형광펜", "Resaltado"],
    "文字色": ["Text Color", "文字色", "글자색", "Color texto"],
    "文字": ["Text", "文字", "텍스트", "Texto"],
    "波浪线": ["Wavy", "波線", "물결선", "Ondulado"],
    "清除标记": ["Clear Mark", "マーク解除", "표시 지우기", "Quitar marca"],
    "♡ 收藏单词": ["♡ Save Word", "♡ 単語を保存", "♡ 단어 저장", "♡ Guardar palabra"],
    "♡ 收藏句子": ["♡ Save Sentence", "♡ 文を保存", "♡ 문장 저장", "♡ Guardar frase"],
    "♥ 取消收藏": ["♥ Saved", "♥ 保存解除", "♥ 저장 취소", "♥ Guardado"],
    "复制": ["Copy", "コピー", "복사", "Copiar"],
    "语境AI": ["Context AI", "文脈AI", "문맥 AI", "IA contextual"],
    "AI设置": ["AI Settings", "AI設定", "AI 설정", "Ajustes IA"],
    "来源与许可": ["Source & License", "出典とライセンス", "출처 및 라이선스", "Fuente y licencia"],
    "管理词典": ["Dictionaries", "辞書管理", "사전 관리", "Diccionarios"],
    "写笔记": ["Note", "メモ", "메모", "Nota"],
    "保存笔记": ["Save Note", "メモを保存", "메모 저장", "Guardar nota"],
    "保存校订": ["Save Revision", "修正を保存", "수정 저장", "Guardar edición"],
    "校订本句译文": ["Edit Translation", "訳文を編集", "번역문 수정", "Editar traducción"],
    "校订译文": ["Edit Translation", "訳文を編集", "번역문 수정", "Editar traducción"],
    "本机译文": ["Local Translation", "ローカル訳文", "로컬 번역문", "Traducción local"],
    "正在查离线词库…": ["Searching offline dictionary…", "オフライン辞書を検索中…", "오프라인 사전 검색 중…", "Buscando en diccionario sin conexión…"],
    "正在翻译…": ["Translating…", "翻訳中…", "번역 중…", "Traduciendo…"],
    "正在翻译整句…": ["Translating sentence…", "文を翻訳中…", "문장 번역 중…", "Traduciendo frase…"],
    "正在重新翻译…": ["Retranslating…", "再翻訳中…", "다시 번역 중…", "Volviendo a traducir…"],
    "正在重新生成译文…": ["Regenerating translation…", "訳文を再生成中…", "번역 다시 생성 중…", "Regenerando traducción…"],
    "离线释义已显示": ["Offline definition loaded", "オフライン辞書を表示", "오프라인 뜻 표시됨", "Definición sin conexión cargada"],
    "离线词典释义": ["Offline Dictionary", "オフライン辞書", "오프라인 사전", "Diccionario sin conexión"],
    "自定义离线释义": ["Custom Dictionary", "カスタム辞書", "사용자 사전", "Diccionario personalizado"],
    "离线词库暂未收录": ["Not found in offline dictionary", "オフライン辞書に未収録", "오프라인 사전에 없음", "No encontrado en el diccionario sin conexión"],
    "离线词典暂无此词释义": ["No offline entry for this word", "この語のオフライン定義はありません", "오프라인 표제어가 없습니다", "Sin entrada sin conexión"],
    "相关短语 · 离线词库": ["Related Phrases · Offline", "関連フレーズ · オフライン", "관련 표현 · 오프라인", "Frases relacionadas · Sin conexión"],
    "AI语境参考 · 非词典原文": ["AI Context Reference · Generated", "AI文脈参考 · 生成テキスト", "AI 문맥 참고 · 생성됨", "Referencia IA · Generado"],
    "AI生成搭配参考": ["AI Collocations", "AIコロケーション参考", "AI 연어 참고", "Colocaciones IA"],
    "AI 模型例句 · 不保证来自原文": ["AI Example · Not from book", "AI例文 · 本文外", "AI 예문 · 원문 외", "Ejemplo IA · No del libro"],
    "双语学习设置": ["Bilingual Settings", "対訳設定", "이중언어 설정", "Ajustes bilingües"],
    "译文显示": ["Translation Display", "訳文の表示", "번역 표시 방식", "Mostrar traducción"],
    "译文选项": ["Translation Options", "翻訳オプション", "번역 옵션", "Opciones de traducción"],
    "按需逐句翻译 · 默认": ["Tap to translate · Default", "タップで翻訳 · デフォルト", "탭하여 번역 · 기본", "Tocar para traducir · Predeterminado"],
    "自动逐句翻译": ["Auto-translate visible sentences", "表示文を自動翻訳", "화면에 보이는 문장 자동 번역", "Traducir automáticamente"],
    "只显示已有逐句缓存": ["Cached translations only", "キャッシュ済み訳文のみ表示", "캐시된 번역만 표시", "Solo traducciones en caché"],
    "显示段落译文": ["Show Translations", "訳文を表示", "번역 표시", "Mostrar traducciones"],
    "隐藏段落译文": ["Hide Translations", "訳文を隠す", "번역 숨기기", "Ocultar traducciones"],
    "收藏与笔记": ["Saved & Notes", "保存とメモ", "저장 및 메모", "Guardados y notas"],
    "暂无收藏": ["Nothing saved yet", "保存項目はまだありません", "저장된 항목이 없습니다", "Aún no hay elementos guardados"],
    "阅读时轻点单词或长按句子即可收藏、写笔记。": ["Tap a word or long-press a sentence while reading to save or take notes.", "読書中に単語をタップ、または文を長押しして保存・メモできます。", "읽는 중 단어를 탭하거나 문장을 길게 눌러 저장하고 메모하세요.", "Toca una palabra o mantén pulsada una frase al leer para guardar o anotar."],
    "单词": ["Words", "単語", "단어", "Palabras"],
    "句子": ["Sentences", "文", "문장", "Frases"],
    "笔记": ["Notes", "メモ", "메모", "Notas"],
    "阅读笔记": ["Reading Notes", "読書メモ", "독서 메모", "Notas de lectura"],
    "回到原文": ["Jump to Text", "本文へ移動", "본문으로 이동", "Ir al texto"],
    "词单与词库": ["Wordlists & Glossaries", "単語帳と辞書データ", "단어장 및 용어집", "Listas y glosarios"],
    "＋ 导入词单": ["+ Import List", "＋ 単語帳を追加", "＋ 단어장 가져오기", "+ Importar lista"],
    "＋ 导入自定义词库": ["+ Import Glossary", "＋ 辞書を追加", "＋ 사용자 사전 추가", "+ Importar glosario"],
    "生词本": ["Vocabulary", "単語帳", "단어장", "Vocabulario"],
    "暂无词单": ["No wordlists yet", "単語帳はまだありません", "단어장이 없습니다", "Aún no hay listas"],
    "可导入自定义词单，或在阅读查词时点击“＋ 生词本”直接收录。": ["Import a wordlist or tap '+ Vocab' while looking up words.", "単語帳をインポートするか、辞書カードで「＋ 単語帳」を押して追加できます。", "단어장을 가져오거나 사전 팝업에서 '+ 단어장'을 눌러 추가하세요.", "Importa una lista o pulsa '+ Vocabulario' al consultar una palabra."],
    "管理词单": ["Manage Wordlists", "単語帳を管理", "단어장 관리", "Gestionar listas"],
    "管理词单  →": ["Manage Wordlists →", "単語帳を管理 →", "단어장 관리 →", "Gestionar listas →"],
    "编辑全部词条": ["Edit All Entries", "全項目を編集", "전체 항목 편집", "Editar entradas"],
    "删除词单": ["Delete List", "単語帳を削除", "단어장 삭제", "Eliminar lista"],
    "保存词条": ["Save Entries", "保存", "저장", "Guardar"],
    "保存设置": ["Save Settings", "設定を保存", "설정 저장", "Guardar ajustes"],
    "名称": ["Name", "名前", "이름", "Nombre"],
    "区分大小写": ["Case Sensitive", "大文字/小文字を区別", "대소문자 구분", "Distinguir mayúsculas"],
    "基础词形匹配": ["Basic Lemma Matching", "基本形の自動一致", "기본형 자동 일치", "Coincidencia de lemas"],
    "界面语言": ["Interface Language", "表示言語", "인터페이스 언어", "Idioma de la interfaz"],
    "显示语言": ["Display Language", "表示言語", "표시 언어", "Idioma de pantalla"],
    "支持 17 种全球与东南亚常用界面语言，自动跟随系统或手动切换。": ["17 global & Southeast Asian UI languages — auto-follow system or switch manually.", "東南アジアを含む17言語の表示に対応。システムに自動追従または手動切替できます。", "동남아시아를 포함한 17개 글로벌 UI 언어 지원 — 시스템 자동 감지 또는 수동 전환.", "17 idiomas globales y del Sudeste Asiático: automático según el sistema o manual."],
    "阅读语言与离线词典": ["Book Languages & Offline Dictionaries", "読書言語とオフライン辞書", "도서 언어 및 오프라인 사전", "Idiomas y diccionarios sin conexión"],
    "支持 30 语种任意方向互译；选择原文与译文语言后，自动匹配对应离线词典按需下载。": ["Translate across 36 languages in any direction. Choose source & target languages to download the matching offline dictionary.", "36言語の双方向翻訳に対応。原文・訳文の言語を選ぶと対応するオフライン辞書が自動で表示されます。", "36개 언어 양방향 번역 지원. 원문과 번역 언어를 선택하면 알맞은 오프라인 사전이 자동 매칭됩니다.", "Traduce entre 36 idiomas en cualquier dirección. Elige idioma original y destino para descargar el diccionario correspondiente."],
    "下载此离线词典": ["Download Dictionary", "この辞書をダウンロード", "이 사전 다운로드", "Descargar diccionario"],
    "下载中…": ["Downloading…", "ダウンロード中…", "다운로드 중…", "Descargando…"],
    "取消下载": ["Cancel Download", "ダウンロード中止", "다운로드 취소", "Cancelar descarga"],
    "删除词典": ["Remove Dictionary", "辞書を削除", "사전 삭제", "Eliminar diccionario"],
    "内置": ["Built-in", "内蔵", "기본 내장", "Integrado"],
    "已内置": ["Built-in", "内蔵", "기본 내장", "Integrado"],
    "已安装": ["Installed", "インストール済", "설치됨", "Instalado"],
    "全部": ["All", "すべて", "전체", "Todos"],
    "译为中文": ["→ 中文", "→ 中文", "→ 中文", "→ 中文"],
    "默认内置，离线可用": ["Pre-installed · Ready offline", "標準内蔵・オフライン対応", "기본 내장 · 오프라인 사용 가능", "Preinstalado · Disponible sin conexión"],
    "管理已安装 / 全部词典": ["Manage All Dictionaries", "すべての辞書を管理", "모든 사전 관리", "Gestionar diccionarios"],
    "离线词典管理": ["Offline Dictionaries", "オフライン辞書管理", "오프라인 사전 관리", "Diccionarios sin conexión"],
    "全部离线词典来自各语种维基词典（CC BY-SA 4.0），下载时自动双重 SHA-256 校验，安装后永久离线可用。": ["All packs come from Wiktionary (CC BY-SA 4.0), dual SHA-256 verified, and work permanently offline.", "全パックは Wiktionary（CC BY-SA 4.0）由来で、SHA-256 検証後は完全オフラインで利用できます。", "모든 사전은 Wiktionary(CC BY-SA 4.0) 기반이며 SHA-256 검증 후 영구 오프라인으로 사용됩니다.", "Todos los diccionarios provienen de Wiktionary (CC BY-SA 4.0), verificados con SHA-256 para uso sin conexión."],
    "当前为「自动识别 → 中文」，默认使用内置英汉离线词典。": ["Auto-detect → Chinese active. Built-in English-Chinese dictionary is ready.", "「自動検出 → 中国語」が有効です。内蔵英中辞書が使用されます。", "'자동 감지 → 중국어' 모드입니다. 기본 영중 사전이 준비되었습니다.", "Modo 'Auto → Chino' activo. Diccionario inglés-chino integrado listo."],
    "当前为「自动识别」模式。": ["Auto-detect source language is active.", "原文言語は「自動検出」モードです。", "원문 언어 자동 감지 모드입니다.", "Detección automática del idioma original activa."],
    "在上方选择具体的「原文语言」与「译文语言」（如 日语 → 英语、中文 → 英语、法语 → 中文），此处将自动匹配对应的离线词典包供您一键下载。": ["Select a specific Source & Target language above to match and download its offline dictionary.", "上で具体的な「原文の言語」と「翻訳先の言語」を選ぶと、対応するオフライン辞書をダウンロードできます。", "위에서 구체적인 '원문 언어'와 '번역 언어'를 선택하면 해당 오프라인 사전을 다운로드할 수 있습니다.", "Selecciona un idioma original y destino arriba para descargar su diccionario sin conexión."],
    "原文语言与译文语言相同，请选择不同的译文语言。": ["Source and target languages are identical. Pick a different target language.", "原文と翻訳先の言語が同じです。別の翻訳先を選んでください。", "원문 언어와 번역 언어가 같습니다. 다른 번역 언어를 선택하세요.", "El idioma original y destino son iguales. Elige otro idioma de destino."],
    "当前语言组合暂无线下维基词典包，整句翻译与语境释义将直接由本地 / 云端 AI 模型完成。": ["No dedicated offline Wiktionary pack for this exact pair yet — local & cloud AI translation still works natively.", "この言語ペア専用のオフライン辞書はまだありませんが、ローカル/クラウド AI 翻訳はそのまま利用できます。", "이 언어 조합 전용 오프라인 사전은 아직 없지만 로컬/클라우드 AI 번역은 그대로 지원됩니다.", "Aún no hay diccionario sin conexión para este par; la traducción IA local y en la nube funciona directamente."],
    "更多词典选项与许可说明": ["More Dictionary Options & License", "辞書の詳細・インポート・ライセンス", "추가 사전 옵션 및 라이선스", "Más opciones y licencia"],
    "导入自定义词库": ["Import Custom Glossary", "カスタム辞書をインポート", "사용자 사전 가져오기", "Importar glosario"],
    "词典版本、署名与许可": ["Dictionary Attribution & License", "辞書の出典・ライセンス", "사전 출처 및 라이선스", "Atribución y licencia"],
    "导入格式与使用权说明": ["Import Format Guide", "インポート形式の説明", "가져오기 형식 안내", "Guía de formato"],
    "正在读取离线词典目录…": ["Loading dictionary catalog…", "辞書カタログを読み込み中…", "사전 목록 불러오는 중…", "Cargando catálogo de diccionarios…"],
    "当前筛选下暂无词典包。": ["No dictionary packs in this filter.", "この条件に一致する辞書はありません。", "이 필터에 해당하는 사전이 없습니다.", "No hay diccionarios en este filtro."],
    "上下文单词解释": ["Contextual Word AI", "単語の文脈AI解説", "문맥 단어 AI 해설", "IA contextual de palabras"],
    "离线词库释义优先；语境解释模型可单独选择，不会覆盖原词典。": ["Offline dictionary is shown first; contextual AI adds sentence-specific meaning.", "オフライン辞書を優先表示し、文脈に応じた解説を補助表示します。", "오프라인 사전을 우선 표시하며, 문맥에 맞는 뜻을 보조로 제공합니다.", "Muestra primero el diccionario sin conexión; la IA añade el sentido en contexto."],
    "单词语境AI来源": ["Word Context AI Provider", "単語文脈AIの提供元", "단어 문맥 AI 제공자", "Proveedor de IA contextual"],
    "本机模型 · 不联网": ["On-device Model · Offline", "端末内モデル · オフライン", "온디바이스 모델 · 오프라인", "Modelo local · Sin conexión"],
    "我明确选择的联网模型": ["Cloud AI (My API)", "クラウドAI（設定済みAPI）", "클라우드 AI (내 API)", "IA en la nube (Mi API)"],
    "关闭语境 AI，只看离线词库": ["Off · Offline Dictionary Only", "オフ · オフライン辞書のみ", "끄기 · 오프라인 사전만", "Desactivado · Solo diccionario"],
    "离线释义后自动补语境": ["Auto-fetch context after dictionary", "辞書表示後に自動で文脈補完", "사전 표시 후 자동으로 문맥 보충", "Completar contexto automáticamente"],
    "说明与更多": ["Details & Info", "説明と詳細", "설명 및 더보기", "Detalles y más"],
    "离线翻译": ["Offline AI Translation", "オフラインAI翻訳", "오프라인 AI 번역", "Traducción IA sin conexión"],
    "支持本机离线模型翻译与云端服务自由切换。": ["Switch freely between on-device offline models and your own cloud AI.", "端末内オフラインモデルとクラウドAIを自由に切り替えできます。", "온디바이스 오프라인 모델과 클라우드 AI를 자유롭게 전환합니다.", "Cambia libremente entre modelos locales sin conexión y tu IA en la nube."],
    "句子 / 段落翻译来源": ["Sentence / Paragraph Provider", "文・段落の翻訳元", "문장 / 문단 번역 제공자", "Proveedor de traducción"],
    "本机模型 · 不联网推理": ["On-device Model · Offline", "端末内モデル · オフライン推論", "온디바이스 모델 · 오프라인 추론", "Modelo local · Sin conexión"],
    "云端 AI · 使用我配置的服务": ["Cloud AI · My Configured API", "クラウドAI · 設定したAPIを使用", "클라우드 AI · 설정한 서비스 사용", "IA en la nube · Mi API"],
    "下载并自动配置": ["Download & Setup", "ダウンロードして設定", "다운로드 및 자동 설정", "Descargar y configurar"],
    "重新下载 / 校验": ["Re-download / Verify", "再ダウンロード / 検証", "다시 다운로드 / 검증", "Redescargar / Verificar"],
    "使用此模型": ["Use This Model", "このモデルを使用", "이 모델 사용", "Usar este modelo"],
    "重新校验并测试": ["Re-verify & Test", "再検証してテスト", "재검증 및 테스트", "Reverificar y probar"],
    "删除模型": ["Remove Model", "モデルを削除", "모델 삭제", "Eliminar modelo"],
    "许可与来源": ["License & Source", "ライセンスと出典", "라이선스 및 출처", "Licencia y fuente"],
    "刷新状态": ["Refresh Status", "状態を更新", "상태 새로고침", "Actualizar estado"],
    "从手机导入模型": ["Import GGUF Model", "端末からモデルを取込", "기기에서 모델 가져오기", "Importar modelo GGUF"],
    "取消下载 / 配置": ["Cancel Download", "ダウンロード中止", "다운로드 취소", "Cancelar descarga"],
    "整句翻译风格": ["Translation Style", "翻訳スタイル", "번역 스타일", "Estilo de traducción"],
    "仅针对整句与段落翻译生效；调整译文措辞风格偏好。": ["Applies to sentence & paragraph translations to tune tone and phrasing.", "文・段落の翻訳における文体や表現の好みを調整します。", "문장 및 문단 번역의 어조와 문체 선호도를 조절합니다.", "Ajusta el tono y estilo de las traducciones de frases y párrafos."],
    "翻译风格": ["Style", "スタイル", "스타일", "Estilo"],
    "忠实自然 · 默认": ["Faithful & Natural · Default", "忠実・自然（標準）", "충실하고 자연스럽게 · 기본", "Fiel y natural · Predeterminado"],
    "简洁": ["Concise", "簡潔", "간결하게", "Conciso"],
    "较有文采 · 不增删内容": ["Literary · No Added Plot", "文芸調・忠実", "문학적 · 내용 왜곡 없음", "Literario · Fiel al texto"],
    "偏直译": ["Literal", "直訳寄り", "직역 위주", "Literal"],
    "补充风格偏好（最多400字）": ["Custom Style Note (max 400 chars)", "補足スタイル指定（最大400字）", "추가 스타일 선호 (최대 400자)", "Nota de estilo (máx. 400)"],
    "云端 AI · 可选": ["Cloud AI · Optional", "クラウドAI（任意）", "클라우드 AI · 선택", "IA en la nube · Opcional"],
    "仅在明确选择联网翻译或释义时使用，不会自动切换。": ["Used only when you explicitly choose Cloud AI; never switches automatically.", "明示的にクラウドAIを選択した場合のみ使用され、自動切替されません。", "클라우드 AI를 명시적으로 선택한 경우에만 사용되며 자동 전환되지 않습니다.", "Solo se usa si eliges explícitamente IA en la nube; nunca cambia automáticamente."],
    "填写云端 AI 配置": ["Configure Cloud AI API", "クラウドAI設定を開く", "클라우드 AI 설정 열기", "Configurar API de IA en la nube"],
    "服务商预设": ["Provider Preset", "プロバイダープリセット", "제공자 프리셋", "Proveedor predefinido"],
    "文本模型名称": ["Text Model", "テキストモデル名", "텍스트 모델 이름", "Modelo de texto"],
    "语音模型名称（默认 tts-1）": ["TTS Model (default tts-1)", "音声モデル名（既定 tts-1）", "음성 모델 이름 (기본 tts-1)", "Modelo TTS (predet. tts-1)"],
    "API Key（不会随备份导出）": ["API Key (excluded from backups)", "APIキー（バックアップに含まれません）", "API 키 (백업에 포함되지 않음)", "API Key (excluida de copias)"],
    "保存 AI 配置": ["Save AI Config", "AI設定を保存", "AI 설정 저장", "Guardar configuración IA"],
    "语音与朗读": ["Speech & Read Aloud", "音声と朗読", "음성 및 낭독", "Voz y lectura en voz alta"],
    "支持原生高保真发音、系统 TTS 音色魔改与云端 AI 朗读。": ["Supports system TTS, offline neural voices, and cloud AI speech.", "システムTTS・オフライン音声・クラウドAI朗読に対応します。", "시스템 TTS, 오프라인 신경망 음성 및 클라우드 AI 낭독을 지원합니다.", "Compatible con TTS del sistema, voces neuronales sin conexión e IA."],
    "朗读语音来源": ["Speech Engine", "音声エンジン", "음성 엔진", "Motor de voz"],
    "点词自动发音": ["Auto-pronounce tapped words", "単語タップ時に自動発音", "단어 탭 시 자동 발음", "Pronunciar al tocar palabra"],
    "阅读时保持亮屏": ["Keep screen awake while reading", "読書中は画面を常時点灯", "읽기 중 화면 켜짐 유지", "Mantener pantalla encendida"],
    "系统语音设置": ["System TTS Settings", "システム音声設定", "시스템 음성 설정", "Ajustes TTS del sistema"],
    "试听英语": ["Preview English", "英語を試聴", "영어 미리듣기", "Probar inglés"],
    "听读偏好": ["Listening Preferences", "聴読設定", "듣기 설정", "Preferencias de audio"],
    "朗读方式": ["Listen Mode", "朗読モード", "낭독 모드", "Modo de escucha"],
    "全英文 · 只听原文": ["Source language only", "原文のみを朗読", "원문만 듣기", "Solo idioma original"],
    "英语 / 中文逐句交替": ["Source & Translation alternating", "原文と訳文を交互に朗読", "원문 / 번역 번갈아 듣기", "Alternar original y traducción"],
    "全英文 ▾": ["Original ▾", "原文のみ ▾", "원문만 ▾", "Original ▾"],
    "英 / 中交替 ▾": ["Bilingual ▾", "交互朗読 ▾", "교차 낭독 ▾", "Bilingüe ▾"],
    "单句循环": ["Loop Sentence", "1文リピート", "한 문장 반복", "Repetir frase"],
    "播完本章停止": ["Stop at Chapter End", "章末で停止", "장 끝에서 정지", "Parar al final del capítulo"],
    "句间停顿": ["Pause Between Sentences", "文間のポーズ", "문장 간 멈춤", "Pausa entre frases"],
    "定时停止": ["Sleep Timer", "スリープタイマー", "취침 타이머", "Temporizador"],
    "不定时": ["Off", "オフ", "꺼짐", "Desactivado"],
    "无停顿": ["None", "なし", "없음", "Sin pausa"],
    "阅读外观": ["Reading Appearance", "外観と読書設定", "읽기 테마 및 서식", "Aspecto de lectura"],
    "四套低眩光纸色主题实时切换，排版与换章方式集中调整。": ["4 low-glare paper themes with instant typography and chapter transition controls.", "4種類の低反射紙色テーマと組版・章切替をリアルタイムに調整できます。", "4가지 저반사 용지 테마와 서식 및 챕터 전환 방식을 즉시 조절합니다.", "4 temas de papel antirreflejo con controles de tipografía y capítulos."],
    "字体、颜色与翻页设置": ["Fonts, Colors & Paging", "フォント・色・ページ送り", "글꼴, 색상 및 넘김 설정", "Fuentes, colores y paginación"],
    "纯阅读中允许点词": ["Allow word tap in Read mode", "原文モードで単語タップを有効化", "원문 모드에서 단어 탭 허용", "Permitir tocar palabras en Lectura"],
    "原文阅读高亮词单": ["Highlight wordlists in Read mode", "原文モードで単語帳をハイライト", "원문 모드에서 단어장 강조", "Resaltar listas en modo Lectura"],
    "双语学习高亮词单": ["Highlight wordlists in Bilingual mode", "対訳モードで単語帳をハイライト", "이중언어 모드에서 단어장 강조", "Resaltar listas en modo Bilingüe"],
    "听读模式高亮词单": ["Highlight wordlists in Listen mode", "聴読モードで単語帳をハイライト", "듣기 모드에서 단어장 강조", "Resaltar listas en modo Escucha"],
    "数据与备份": ["Data & Backup", "データとバックアップ", "데이터 및 백업", "Datos y copias de seguridad"],
    "备份含原文与私人内容，请妥善保管。": ["Backups include books and notes (API keys excluded). Keep safely.", "バックアップには書籍とメモが含まれます（APIキーは除外）。", "백업에는 책과 메모가 포함됩니다(API 키 제외).", "Las copias incluyen libros y notas (sin claves API)."],
    "导出完整备份": ["Export Full Backup", "フルバックアップを書き出す", "전체 백업 내보내기", "Exportar copia completa"],
    "恢复备份": ["Restore Backup", "バックアップを復元", "백업 복원", "Restaurar copia"],
    "离线翻译磁盘库": ["Offline Translation Cache", "オフライン翻訳キャッシュ", "오프라인 번역 캐시", "Caché de traducciones"],
    "清空翻译磁盘缓存": ["Clear Translation Cache", "翻訳キャッシュを削除", "번역 캐시 지우기", "Borrar caché de traducciones"],
    "⚡ 立即释放运行内存": ["⚡ Free Runtime Memory", "⚡ メモリを解放", "⚡ 메모리 즉시 정리", "⚡ Liberar memoria"],
    "隐私与联网说明": ["Privacy & Network", "プライバシーと通信", "개인정보 및 네트워크", "Privacidad y red"],
    "书籍、词单、收藏和笔记默认只在本机保存，不含统计或广告 SDK。": ["Books, wordlists, favorites and notes stay on your device. Zero analytics or ad SDKs.", "書籍・単語帳・メモは端末内のみに保存され、解析や広告SDKは一切含みません。", "책, 단어장, 즐겨찾기, 메모는 기기에만 저장되며 추적/광고 SDK가 없습니다.", "Tus libros, listas y notas se guardan solo en tu dispositivo. Sin rastreadores ni anuncios."],
    "完整说明": ["Full Details", "詳しい説明", "전체 설명", "Detalles completos"],
    "原文语种已切换": ["Source language updated", "原文の言語を変更しました", "원문 언어가 변경되었습니다", "Idioma original actualizado"],
    "目标译文语种已切换": ["Target language updated", "翻訳先の言語を変更しました", "번역 언어가 변경되었습니다", "Idioma destino actualizado"],
    "已互换原文与译文语种": ["Swapped source & target languages", "原文と翻訳先を入れ替えました", "원문과 번역 언어를 맞바꾸었습니다", "Idiomas intercambiados"],
    "请先选择具体的原文语种后再互换": ["Select a specific source language before swapping", "先に具体的な原文言語を選んでください", "먼저 구체적인 원문 언어를 선택하세요", "Elige primero un idioma original concreto"],
    "已添加书签": ["Bookmark added", "しおりを追加しました", "북마크를 추가했습니다", "Marcador añadido"],
    "这里已有书签": ["Already bookmarked", "すでにしおりがあります", "이미 북마크되어 있습니다", "Ya tiene marcador"],
    "已取消收藏": ["Removed from saved", "保存を解除しました", "저장을 취소했습니다", "Eliminado de guardados"],
    "已在收藏中": ["Already saved", "すでに保存済みです", "이미 저장되어 있습니다", "Ya está guardado"],
    "单词已收藏，原文语境已保留": ["Word saved with context", "単語を文脈付きで保存しました", "단어가 문맥과 함께 저장되었습니다", "Palabra guardada con contexto"],
    "句子已收藏，阅读位置已保留": ["Sentence saved with position", "文を位置情報付きで保存しました", "문장이 위치와 함께 저장되었습니다", "Frase guardada con posición"],
    "已从生词本移除": ["Removed from vocabulary", "単語帳から削除しました", "단어장에서 제거했습니다", "Eliminado del vocabulario"],
    "已加入生词本（下划线标记）": ["Added to vocabulary", "単語帳に追加しました", "단어장에 추가했습니다", "Añadido al vocabulario"],
    "已更新单词标记": ["Word mark updated", "単語マークを更新しました", "단어 표시를 업데이트했습니다", "Marca actualizada"],
    "已清除标记": ["Mark cleared", "マークを解除しました", "표시를 지웠습니다", "Marca eliminada"],
    "笔记已保存": ["Note saved", "メモを保存しました", "메모가 저장되었습니다", "Nota guardada"],
    "AI 配置已保存": ["AI settings saved", "AI設定を保存しました", "AI 설정이 저장되었습니다", "Ajustes de IA guardados"],
    "备份已恢复": ["Backup restored", "バックアップを復元しました", "백업이 복원되었습니다", "Copia restaurada"],
    "已清空翻译磁盘缓存": ["Translation cache cleared", "翻訳キャッシュを削除しました", "번역 캐시를 비웠습니다", "Caché de traducciones borrada"],
    "已深度释放运行内存与图形缓存": ["Memory cleared", "メモリを解放しました", "메모리를 정리했습니다", "Memoria liberada"],
    "界面语言已切换": ["Interface language updated", "表示言語を切り替えました", "인터페이스 언어가 변경되었습니다", "Idioma de interfaz actualizado"],
  };

  // Additional 12 global + Southeast Asian UI packs (falls back to English for unlisted long strings)
  const EXTRA = {
    "zh-TW": {
      "书架": "書架", "收藏": "收藏", "词单": "詞單", "设置": "設定", "关闭": "關閉",
      "返回书架": "返回書架", "搜索书架": "搜尋書架", "正在阅读": "正在閱讀", "在读书桌": "在讀書桌",
      "书桌": "書桌", "平铺": "平鋪", "全部书籍": "全部書籍", "＋ 导入": "＋ 匯入", "＋ 导入书籍": "＋ 匯入書籍",
      "开始阅读": "開始閱讀", "继续阅读": "繼續閱讀", "原文阅读": "原文閱讀", "双语学习": "雙語學習",
      "沉浸听读": "沉浸聽讀", "目录": "目錄", "Aa 排版": "Aa 排版", "♧ 书签": "♧ 書籤", "书签": "書籤",
      "纸色主题": "紙色主題", "素纸白": "素紙白", "古籍黄": "古籍黃", "竹青绿": "竹青綠", "深橄榄": "深橄欖",
      "字号": "字級", "行距": "行距", "换章模式": "換章模式", "无缝衔接": "無縫銜接", "上拉切章": "上拉切章", "手动换章": "手動換章",
      "界面语言": "介面語言", "显示语言": "顯示語言", "阅读语言与离线词典": "閱讀語言與離線詞典",
      "原文语言": "原文語言", "译文语言": "譯文語言", "下载此离线词典": "下載此離線詞典", "删除词典": "刪除詞典",
      "管理已安装 / 全部词典": "管理已安裝 / 全部詞典", "已安装": "已安裝", "内置": "內建", "全部": "全部",
      "离线翻译": "離線翻譯", "上下文单词解释": "語境單字釋義", "整句翻译风格": "整句翻譯風格",
      "云端 AI · 可选": "雲端 AI · 選用", "语音与朗读": "語音與朗讀", "阅读外观": "閱讀外觀",
      "数据与备份": "資料與備份", "离线翻译磁盘库": "離線翻譯快取", "隐私与联网说明": "隱私與連線說明",
      "界面语言已切换": "介面語言已切換", "逐句翻译": "逐句翻譯", "翻译整句": "翻譯整句",
      "＋ 生词本": "＋ 生字本", "✓ 生词本": "✓ 生字本", "✎ 标记": "✎ 標記", "复制": "複製", "语境AI": "語境AI",
    },
    vi: {
      "书架": "Tủ sách", "收藏": "Đã lưu", "词单": "Từ vựng", "设置": "Cài đặt", "关闭": "Đóng",
      "返回书架": "Về tủ sách", "搜索书架": "Tìm sách", "正在阅读": "Đang đọc", "在读书桌": "Bàn đọc",
      "书桌": "Bàn", "平铺": "Lưới", "全部书籍": "Tất cả sách", "＋ 导入": "+ Nhập", "＋ 导入书籍": "+ Nhập sách",
      "公版书源": "Sách miễn phí", "书桌尚空": "Tủ sách trống", "开始阅读": "Bắt đầu đọc", "继续阅读": "Đọc tiếp",
      "删除书籍": "Xóa sách", "删除": "Xóa", "原文阅读": "Đọc", "双语学习": "Song ngữ", "沉浸听读": "Nghe đọc",
      "目录": "Mục lục", "章节目录": "Mục lục", "Aa 排版": "Aa Giao diện", "♧ 书签": "Đánh dấu", "书签": "Đánh dấu",
      "纸色主题": "Màu giấy", "素纸白": "Giấy trắng", "古籍黄": "Giấy cổ", "竹青绿": "Xanh trúc", "深橄榄": "Ô liu tối",
      "字号": "Cỡ chữ", "行距": "Giãn dòng", "换章模式": "Chuyển chương", "无缝衔接": "Liền mạch", "上拉切章": "Kéo lên", "手动换章": "Thủ công",
      "‹ 上一章": "‹ Trước", "下一章 ›": "Tiếp ›", "— 全书完 —": "— Hết sách —",
      "↓ 继续下滑衔接下一章": "↓ Cuộn xuống để đọc chương tiếp", "↑ 上拉进入下一章": "↑ Kéo lên để sang chương tiếp",
      "译": "Dịch", "逐句翻译": "Dịch đoạn", "翻译整句": "Dịch cả câu", "整句翻译": "Dịch câu", "重译": "Dịch lại", "编辑": "Sửa",
      "＋ 生词本": "+ Sổ từ", "✓ 生词本": "✓ Đã lưu từ", "✎ 标记": "✎ Đánh dấu", "复制": "Sao chép", "语境AI": "AI ngữ cảnh",
      "♡ 收藏单词": "♡ Lưu từ", "♡ 收藏句子": "♡ Lưu câu", "♥ 取消收藏": "♥ Đã lưu", "写笔记": "Ghi chú",
      "收藏与笔记": "Đã lưu & Ghi chú", "单词": "Từ vựng", "句子": "Câu", "笔记": "Ghi chú", "词单与词库": "Danh sách từ",
      "界面语言": "Ngôn ngữ giao diện", "显示语言": "Ngôn ngữ hiển thị",
      "支持 17 种全球与东南亚常用界面语言，自动跟随系统或手动切换。": "Hỗ trợ 17 ngôn ngữ (gồm Đông Nam Á) — tự động theo hệ thống hoặc chọn thủ công.",
      "阅读语言与离线词典": "Ngôn ngữ sách & Từ điển ngoại tuyến",
      "支持 30 语种任意方向互译；选择原文与译文语言后，自动匹配对应离线词典按需下载。": "Dịch 36 ngôn ngữ hai chiều. Chọn ngôn ngữ gốc và đích để tải từ điển ngoại tuyến tương ứng.",
      "原版书语言与译文": "Ngôn ngữ sách & Bản dịch", "原文语言": "Ngôn ngữ gốc", "译文语言": "Ngôn ngữ dịch",
      "下载此离线词典": "Tải từ điển ngoại tuyến", "下载中…": "Đang tải…", "取消下载": "Hủy tải", "删除词典": "Xóa từ điển",
      "管理已安装 / 全部词典": "Quản lý tất cả từ điển", "离线词典管理": "Từ điển ngoại tuyến",
      "已安装": "Đã cài", "内置": "Có sẵn", "全部": "Tất cả", "导入自定义词库": "Nhập từ điển tùy chỉnh",
      "上下文单词解释": "AI giải thích ngữ cảnh", "离线翻译": "Dịch AI ngoại tuyến", "整句翻译风格": "Phong cách dịch",
      "云端 AI · 可选": "AI đám mây · Tùy chọn", "语音与朗读": "Giọng nói & Đọc to", "阅读外观": "Giao diện đọc",
      "数据与备份": "Dữ liệu & Sao lưu", "离线翻译磁盘库": "Bộ nhớ đệm bản dịch", "隐私与联网说明": "Quyền riêng tư",
      "导出完整备份": "Xuất bản sao lưu", "恢复备份": "Khôi phục sao lưu", "界面语言已切换": "Đã đổi ngôn ngữ giao diện",
      "▶ 播放": "▶ Phát", "Ⅱ 暂停": "Ⅱ Tạm dừng", "朗读": "Đọc to", "自动翻页": "Tự cuộn",
    },
    th: {
      "书架": "ชั้นหนังสือ", "收藏": "บันทึก", "词单": "คำศัพท์", "设置": "ตั้งค่า", "关闭": "ปิด",
      "返回书架": "กลับชั้นหนังสือ", "搜索书架": "ค้นหาหนังสือ", "正在阅读": "กำลังอ่าน", "在读书桌": "โต๊ะอ่าน",
      "书桌": "โต๊ะ", "平铺": "ตาราง", "全部书籍": "หนังสือทั้งหมด", "＋ 导入": "+ นำเข้า", "＋ 导入书籍": "+ นำเข้าหนังสือ",
      "公版书源": "หนังสือฟรี", "书桌尚空": "ยังไม่มีหนังสือ", "开始阅读": "เริ่มอ่าน", "继续阅读": "อ่านต่อ",
      "删除书籍": "ลบหนังสือ", "删除": "ลบ", "原文阅读": "อ่าน", "双语学习": "สองภาษา", "沉浸听读": "ฟังอ่าน",
      "目录": "สารบัญ", "章节目录": "สารบัญ", "Aa 排版": "Aa รูปแบบ", "♧ 书签": "คั่นหน้า", "书签": "ที่คั่นหน้า",
      "纸色主题": "ธีมกระดาษ", "素纸白": "ขาวนวล", "古籍黄": "กระดาษเก่า", "竹青绿": "เขียวไผ่", "深橄榄": "โอลีฟมืด",
      "字号": "ขนาดตัวอักษร", "行距": "ระยะห่างบรรทัด", "换章模式": "เปลี่ยนบท", "无缝衔接": "ต่อเนื่อง", "上拉切章": "ปัดขึ้น", "手动换章": "กดเอง",
      "‹ 上一章": "‹ ก่อนหน้า", "下一章 ›": "ถัดไป ›", "— 全书完 —": "— จบเล่ม —",
      "↓ 继续下滑衔接下一章": "↓ เลื่อนลงเพื่ออ่านบทถัดไป", "↑ 上拉进入下一章": "↑ ปัดขึ้นเพื่อไปบทถัดไป",
      "译": "แปล", "逐句翻译": "แปลย่อหน้า", "翻译整句": "แปลทั้งประโยค", "整句翻译": "แปลประโยค", "重译": "แปลใหม่", "编辑": "แก้ไข",
      "＋ 生词本": "+ คำศัพท์", "✓ 生词本": "✓ บันทึกแล้ว", "✎ 标记": "✎ ไฮไลต์", "复制": "คัดลอก", "语境AI": "AI บริบท",
      "♡ 收藏单词": "♡ เก็บคำ", "♡ 收藏句子": "♡ เก็บประโยค", "♥ 取消收藏": "♥ เก็บแล้ว", "写笔记": "จดโน้ต",
      "收藏与笔记": "ที่บันทึกและโน้ต", "单词": "คำศัพท์", "句子": "ประโยค", "笔记": "โน้ต", "词单与词库": "คลังคำศัพท์",
      "界面语言": "ภาษาของแอป", "显示语言": "ภาษาที่แสดง",
      "支持 17 种全球与东南亚常用界面语言，自动跟随系统或手动切换。": "รองรับ 17 ภาษา (รวมเอเชียตะวันออกเฉียงใต้) ตามระบบอัตโนมัติหรือเลือกเองได้",
      "阅读语言与离线词典": "ภาษาหนังสือ & พจนานุกรมออฟไลน์",
      "支持 30 语种任意方向互译；选择原文与译文语言后，自动匹配对应离线词典按需下载。": "แปลได้ 36 ภาษา เลือกภาษาต้นฉบับและภาษาแปลเพื่อดาวน์โหลดพจนานุกรมออฟไลน์ที่ตรงกัน",
      "原版书语言与译文": "ภาษาหนังสือและคำแปล", "原文语言": "ภาษาต้นฉบับ", "译文语言": "ภาษาที่แปล",
      "下载此离线词典": "ดาวน์โหลดพจนานุกรมนี้", "下载中…": "กำลังดาวน์โหลด…", "取消下载": "ยกเลิก", "删除词典": "ลบพจนานุกรม",
      "管理已安装 / 全部词典": "จัดการพจนานุกรมทั้งหมด", "离线词典管理": "พจนานุกรมออฟไลน์",
      "已安装": "ติดตั้งแล้ว", "内置": "ในตัว", "全部": "ทั้งหมด", "导入自定义词库": "นำเข้าพจนานุกรมเอง",
      "上下文单词解释": "AI อธิบายตามบริบท", "离线翻译": "แปล AI ออฟไลน์", "整句翻译风格": "สไตล์การแปล",
      "云端 AI · 可选": "คลาวด์ AI (ตัวเลือก)", "语音与朗读": "เสียงและการอ่านออกเสียง", "阅读外观": "รูปแบบการอ่าน",
      "数据与备份": "ข้อมูลและสำรองข้อมูล", "离线翻译磁盘库": "แคชคำแปลออฟไลน์", "隐私与联网说明": "ความเป็นส่วนตัว",
      "导出完整备份": "ส่งออกข้อมูลสำรอง", "恢复备份": "กู้คืนข้อมูล", "界面语言已切换": "เปลี่ยนภาษาของแอปแล้ว",
      "▶ 播放": "▶ เล่น", "Ⅱ 暂停": "Ⅱ หยุด", "朗读": "อ่านออกเสียง", "自动翻页": "เลื่อนอัตโนมัติ",
    },
    id: {
      "书架": "Rak", "收藏": "Simpan", "词单": "Kosakata", "设置": "Setelan", "关闭": "Tutup",
      "返回书架": "Kembali ke Rak", "搜索书架": "Cari Buku", "正在阅读": "Sedang Dibaca", "在读书桌": "Meja Baca",
      "书桌": "Meja", "平铺": "Kisi", "全部书籍": "Semua Buku", "＋ 导入": "+ Impor", "＋ 导入书籍": "+ Impor Buku",
      "公版书源": "Buku Gratis", "书桌尚空": "Rak buku kosong", "开始阅读": "Mulai Baca", "继续阅读": "Lanjut Baca",
      "删除书籍": "Hapus Buku", "删除": "Hapus", "原文阅读": "Baca", "双语学习": "Dwibahasa", "沉浸听读": "Dengar",
      "目录": "Daftar Isi", "章节目录": "Daftar Isi", "Aa 排版": "Aa Tata Letak", "♧ 书签": "Markah", "书签": "Markah",
      "纸色主题": "Tema Kertas", "素纸白": "Putih Gading", "古籍黄": "Kertas Klasik", "竹青绿": "Hijau Bambu", "深橄榄": "Zaitun Gelap",
      "字号": "Ukuran Font", "行距": "Spasi Baris", "换章模式": "Pindah Bab", "无缝衔接": "Mulus", "上拉切章": "Tarik Atas", "手动换章": "Manual",
      "‹ 上一章": "‹ Sebelumnya", "下一章 ›": "Berikutnya ›", "— 全书完 —": "— Tamat —",
      "↓ 继续下滑衔接下一章": "↓ Gulir ke bawah untuk bab berikutnya", "↑ 上拉进入下一章": "↑ Tarik ke atas untuk bab berikutnya",
      "译": "Terj", "逐句翻译": "Terjemahkan Paragraf", "翻译整句": "Terjemahkan Kalimat", "整句翻译": "Terjemahan Kalimat", "重译": "Ulang", "编辑": "Edit",
      "＋ 生词本": "+ Kosakata", "✓ 生词本": "✓ Tersimpan", "✎ 标记": "✎ Tandai", "复制": "Salin", "语境AI": "AI Konteks",
      "♡ 收藏单词": "♡ Simpan Kata", "♡ 收藏句子": "♡ Simpan Kalimat", "♥ 取消收藏": "♥ Disimpan", "写笔记": "Catatan",
      "收藏与笔记": "Tersimpan & Catatan", "单词": "Kata", "句子": "Kalimat", "笔记": "Catatan", "词单与词库": "Daftar Kosakata",
      "界面语言": "Bahasa Antarmuka", "显示语言": "Bahasa Tampilan",
      "支持 17 种全球与东南亚常用界面语言，自动跟随系统或手动切换。": "Mendukung 17 bahasa global & Asia Tenggara — otomatis ikuti sistem atau pilih manual.",
      "阅读语言与离线词典": "Bahasa Buku & Kamus Offline",
      "支持 30 语种任意方向互译；选择原文与译文语言后，自动匹配对应离线词典按需下载。": "Terjemahkan 36 bahasa ke segala arah. Pilih bahasa sumber & target untuk mengunduh kamus offline.",
      "原版书语言与译文": "Bahasa Buku & Terjemahan", "原文语言": "Bahasa Asli", "译文语言": "Bahasa Terjemahan",
      "下载此离线词典": "Unduh Kamus Offline", "下载中…": "Mengunduh…", "取消下载": "Batal Unduh", "删除词典": "Hapus Kamus",
      "管理已安装 / 全部词典": "Kelola Semua Kamus", "离线词典管理": "Kamus Offline",
      "已安装": "Terpasang", "内置": "Bawaan", "全部": "Semua", "导入自定义词库": "Impor Kamus Kustom",
      "上下文单词解释": "AI Konteks Kata", "离线翻译": "Terjemahan AI Offline", "整句翻译风格": "Gaya Terjemahan",
      "云端 AI · 可选": "AI Cloud · Opsional", "语音与朗读": "Suara & Baca Lantang", "阅读外观": "Tampilan Baca",
      "数据与备份": "Data & Cadangan", "离线翻译磁盘库": "Cache Terjemahan", "隐私与联网说明": "Privasi & Jaringan",
      "导出完整备份": "Ekspor Cadangan", "恢复备份": "Pulihkan Cadangan", "界面语言已切换": "Bahasa antarmuka diperbarui",
      "▶ 播放": "▶ Putar", "Ⅱ 暂停": "Ⅱ Jeda", "朗读": "Bacakan", "自动翻页": "Gulir Otomatis",
    },
    ms: {
      "书架": "Rak", "收藏": "Simpan", "词单": "Kosa Kata", "设置": "Tetapan", "关闭": "Tutup",
      "返回书架": "Kembali ke Rak", "搜索书架": "Cari Buku", "正在阅读": "Sedang Dibaca", "在读书桌": "Meja Bacaan",
      "书桌": "Meja", "平铺": "Grid", "全部书籍": "Semua Buku", "＋ 导入": "+ Import", "＋ 导入书籍": "+ Import Buku",
      "开始阅读": "Mula Baca", "继续阅读": "Teruskan Baca", "原文阅读": "Baca", "双语学习": "Dwibahasa", "沉浸听读": "Dengar",
      "目录": "Kandungan", "Aa 排版": "Aa Reka Letak", "♧ 书签": "Penanda", "书签": "Penanda",
      "纸色主题": "Tema Kertas", "字号": "Saiz Fon", "行距": "Jarak Baris", "换章模式": "Tukar Bab",
      "无缝衔接": "Lancar", "上拉切章": "Tarik Atas", "手动换章": "Manual",
      "界面语言": "Bahasa Antara Muka", "显示语言": "Bahasa Paparan",
      "支持 17 种全球与东南亚常用界面语言，自动跟随系统或手动切换。": "17 bahasa global & Asia Tenggara — ikut sistem secara automatik atau tukar manual.",
      "阅读语言与离线词典": "Bahasa Buku & Kamus Luar Talian",
      "原文语言": "Bahasa Asal", "译文语言": "Bahasa Terjemahan", "下载此离线词典": "Muat Turun Kamus",
      "删除词典": "Padam Kamus", "管理已安装 / 全部词典": "Urus Semua Kamus", "已安装": "Dipasang", "内置": "Terbina", "全部": "Semua",
      "离线翻译": "Terjemahan AI Luar Talian", "上下文单词解释": "AI Konteks Perkataan", "整句翻译风格": "Gaya Terjemahan",
      "云端 AI · 可选": "AI Awan · Pilihan", "语音与朗读": "Suara & Bacaan", "阅读外观": "Paparan Bacaan",
      "数据与备份": "Data & Sandaran", "隐私与联网说明": "Privasi & Rangkaian", "界面语言已切换": "Bahasa antara muka dikemas kini",
      "逐句翻译": "Terjemah Perenggan", "翻译整句": "Terjemah Ayat", "＋ 生词本": "+ Kosa Kata", "复制": "Salin",
    },
    tl: {
      "书架": "Estante", "收藏": "Naka-save", "词单": "Bokabularyo", "设置": "Mga Setting", "关闭": "Isara",
      "返回书架": "Bumalik", "搜索书架": "Maghanap", "正在阅读": "Binabasa Ngayon", "全部书籍": "Lahat ng Aklat",
      "＋ 导入": "+ Mag-import", "＋ 导入书籍": "+ Mag-import ng Aklat", "开始阅读": "Simulan", "继续阅读": "Ipagpatuloy",
      "原文阅读": "Basa", "双语学习": "Bilingguwal", "沉浸听读": "Makinig", "目录": "Nilalaman", "Aa 排版": "Aa Anyo",
      "♧ 书签": "Bookmark", "纸色主题": "Tema ng Papel", "字号": "Laki ng Teksto", "行距": "Espasyo",
      "换章模式": "Lipat ng Kabanata", "无缝衔接": "Tuloy-tuloy", "上拉切章": "Hila Pataas", "手动换章": "Manwal",
      "界面语言": "Wika ng Interface", "显示语言": "Wika ng Display",
      "支持 17 种全球与东南亚常用界面语言，自动跟随系统或手动切换。": "17 pandaigdigang wika at Timog-Silangang Asya — awtomatiko sa system o manual.",
      "阅读语言与离线词典": "Wika ng Aklat & Offline na Diksyunaryo",
      "原文语言": "Orihinal na Wika", "译文语言": "Wika ng Salin", "下载此离线词典": "I-download ang Diksyunaryo",
      "删除词典": "Alisin", "管理已安装 / 全部词典": "Pamahalaan Lahat ng Diksyunaryo", "已安装": "Naka-install", "内置": "Built-in", "全部": "Lahat",
      "离线翻译": "Offline AI Pagsasalin", "上下文单词解释": "AI Konteksto ng Salita", "整句翻译风格": "Estilo ng Salin",
      "云端 AI · 可选": "Cloud AI · Opsyonal", "语音与朗读": "Boses at Pagbasa", "阅读外观": "Hitsura",
      "数据与备份": "Data at Backup", "隐私与联网说明": "Privacy", "界面语言已切换": "Napalitan ang wika ng interface",
      "逐句翻译": "Isalin ang Talata", "翻译整句": "Isalin ang Pangungusap", "＋ 生词本": "+ Bokabularyo", "复制": "Kopyahin",
    },
    my: {
      "书架": "စာအုပ်စင်", "收藏": "သိမ်းဆည်း", "词单": "ဝေါဟာရ", "设置": "ဆက်တင်", "关闭": "ပိတ်ရန်",
      "返回书架": "စာအုပ်စင်သို့", "搜索书架": "စာအုပ်ရှာရန်", "正在阅读": "ဖတ်နေဆဲ", "全部书籍": "စာအုပ်အားလုံး",
      "＋ 导入": "+ ထည့်သွင်း", "＋ 导入书籍": "+ စာအုပ်ထည့်သွင်းရန်", "开始阅读": "စတင်ဖတ်ရန်", "继续阅读": "ဆက်လက်ဖတ်ရန်",
      "原文阅读": "ဖတ်ရန်", "双语学习": "နှစ်ဘာသာ", "沉浸听读": "နားထောင်", "目录": "မာတိကာ", "Aa 排版": "Aa ပုံစံ",
      "♧ 书签": "မှတ်သား", "界面语言": "အင်တာဖေ့စ် ဘာသာစကား", "显示语言": "ပြသမည့်ဘာသာစကား",
      "阅读语言与离线词典": "စာအုပ်ဘာသာစကားနှင့် အော့ဖ်လိုင်းအဘိဓာန်",
      "原文语言": "မူရင်းဘာသာ", "译文语言": "ဘာသာပြန်မည့်ဘာသာ", "下载此离线词典": "အဘိဓာန်ဒေါင်းလုဒ်",
      "管理已安装 / 全部词典": "အဘိဓာန်အားလုံး စီမံရန်", "已安装": "ထည့်သွင်းပြီး", "内置": "ပါပြီး", "全部": "အားလုံး",
      "离线翻译": "အော့ဖ်လိုင်း AI ဘာသာပြန်", "语音与朗读": "အသံနှင့် ဖတ်ပြခြင်း", "数据与备份": "ဒေတာနှင့် အရန်သိမ်း",
      "界面语言已切换": "ဘာသာစကား ပြောင်းလဲပြီးပါပြီ",
    },
    fr: {
      "书架": "Bibliothèque", "收藏": "Favoris", "词单": "Vocabulaire", "设置": "Paramètres", "关闭": "Fermer",
      "返回书架": "Retour", "搜索书架": "Rechercher", "正在阅读": "En cours", "全部书籍": "Tous les livres",
      "＋ 导入": "+ Importer", "＋ 导入书籍": "+ Importer un livre", "开始阅读": "Commencer", "继续阅读": "Continuer",
      "原文阅读": "Lecture", "双语学习": "Bilingue", "沉浸听读": "Écoute", "目录": "Sommaire", "Aa 排版": "Aa Mise en page",
      "♧ 书签": "Signet", "纸色主题": "Thème papier", "字号": "Taille", "行距": "Interligne",
      "换章模式": "Changement de chapitre", "无缝衔接": "Continu", "上拉切章": "Glisser", "手动换章": "Manuel",
      "界面语言": "Langue de l'interface", "显示语言": "Langue d'affichage",
      "阅读语言与离线词典": "Langues & Dictionnaires hors ligne",
      "原文语言": "Langue source", "译文语言": "Langue cible", "下载此离线词典": "Télécharger le dictionnaire",
      "删除词典": "Supprimer", "管理已安装 / 全部词典": "Gérer tous les dictionnaires", "已安装": "Installé", "内置": "Intégré", "全部": "Tous",
      "离线翻译": "Traduction IA hors ligne", "上下文单词解释": "IA contextuelle", "整句翻译风格": "Style de traduction",
      "云端 AI · 可选": "IA Cloud · Optionnel", "语音与朗读": "Voix & Lecture", "阅读外观": "Apparence",
      "数据与备份": "Données & Sauvegarde", "隐私与联网说明": "Confidentialité", "界面语言已切换": "Langue mise à jour",
      "逐句翻译": "Traduire le paragraphe", "翻译整句": "Traduire la phrase", "＋ 生词本": "+ Vocab", "复制": "Copier",
    },
    de: {
      "书架": "Regal", "收藏": "Gespeichert", "词单": "Vokabeln", "设置": "Einstellungen", "关闭": "Schließen",
      "返回书架": "Zurück", "搜索书架": "Suchen", "正在阅读": "Aktuell", "在读书桌": "Lesepult", "书桌": "Pult", "平铺": "Raster", "全部书籍": "Alle Bücher",
      "＋ 导入": "+ Import", "＋ 导入书籍": "+ Buch importieren", "公版书源": "Gratis-Klassiker", "书桌尚空": "Regal ist leer", "开始阅读": "Lesen", "继续阅读": "Weiterlesen",
      "原文阅读": "Lesen", "双语学习": "Zweisprachig", "沉浸听读": "Hören", "目录": "Inhalt", "章节目录": "Inhaltsverzeichnis", "Aa 排版": "Aa Layout",
      "♧ 书签": "Lesezeichen", "书签": "Lesezeichen", "纸色主题": "Papier-Design", "素纸白": "Elfenbein", "古籍黄": "Pergament", "竹青绿": "Bambus", "深橄榄": "Dunkeloliv",
      "字号": "Schriftgröße", "行距": "Zeilenabstand", "换章模式": "Kapitelwechsel", "无缝衔接": "Nahtlos", "上拉切章": "Hochziehen", "手动换章": "Manuell",
      "‹ 上一章": "‹ Vorheriges", "下一章 ›": "Nächstes ›", "— 全书完 —": "— Ende —",
      "↓ 继续下滑衔接下一章": "↓ Weiterrollen für nächstes Kapitel", "↑ 上拉进入下一章": "↑ Nach oben ziehen für nächstes Kapitel",
      "界面语言": "App-Sprache", "显示语言": "Anzeigesprache",
      "支持 17 种全球与东南亚常用界面语言，自动跟随系统或手动切换。": "17 globale & südostasiatische Sprachen — automatisch nach System oder manuell.",
      "阅读语言与离线词典": "Buchsprachen & Offline-Wörterbücher",
      "支持 30 语种任意方向互译；选择原文与译文语言后，自动匹配对应离线词典按需下载。": "Übersetze zwischen 36 Sprachen in jede Richtung. Wähle Quell- und Zielsprache für das passende Offline-Wörterbuch.",
      "原版书语言与译文": "Buch- & Übersetzungssprache", "原文语言": "Quellsprache", "译文语言": "Zielsprache",
      "下载此离线词典": "Wörterbuch herunterladen", "下载中…": "Lädt herunter…", "取消下载": "Abbrechen",
      "删除词典": "Löschen", "管理已安装 / 全部词典": "Alle Wörterbücher verwalten", "离线词典管理": "Offline-Wörterbücher",
      "已安装": "Installiert", "内置": "Integriert", "全部": "Alle", "导入自定义词库": "Eigenes Glossar importieren",
      "离线翻译": "Offline-KI-Übersetzung", "上下文单词解释": "Kontext-KI", "整句翻译风格": "Übersetzungsstil",
      "云端 AI · 可选": "Cloud-KI · Optional", "语音与朗读": "Sprache & Vorlesen", "阅读外观": "Darstellung",
      "数据与备份": "Daten & Backup", "离线翻译磁盘库": "Übersetzungs-Cache", "隐私与联网说明": "Datenschutz", "界面语言已切换": "App-Sprache aktualisiert",
      "导出完整备份": "Backup exportieren", "恢复备份": "Backup wiederherstellen", "▶ 播放": "▶ Abspielen", "Ⅱ 暂停": "Ⅱ Pause", "朗读": "Vorlesen", "自动翻页": "Auto-Scroll",
      "译": "Üb", "逐句翻译": "Absatz übersetzen", "翻译整句": "Satz übersetzen", "整句翻译": "Satzübersetzung", "重译": "Neu übersetzen", "编辑": "Bearbeiten",
      "＋ 生词本": "+ Vokabel", "✓ 生词本": "✓ Gespeichert", "✎ 标记": "✎ Markieren", "复制": "Kopieren", "语境AI": "Kontext-KI",
      "♡ 收藏单词": "♡ Wort merken", "♡ 收藏句子": "♡ Satz merken", "♥ 取消收藏": "♥ Gemerkt", "写笔记": "Notiz",
    },
    pt: {
      "书架": "Estante", "收藏": "Salvos", "词单": "Vocabulário", "设置": "Ajustes", "关闭": "Fechar",
      "返回书架": "Voltar", "搜索书架": "Buscar", "正在阅读": "Lendo agora", "全部书籍": "Todos os livros",
      "＋ 导入": "+ Importar", "＋ 导入书籍": "+ Importar livro", "开始阅读": "Começar", "继续阅读": "Continuar",
      "原文阅读": "Leitura", "双语学习": "Bilíngue", "沉浸听读": "Ouvir", "目录": "Sumário", "Aa 排版": "Aa Layout",
      "♧ 书签": "Marcador", "纸色主题": "Tema de papel", "字号": "Tamanho", "行距": "Entrelinhas",
      "换章模式": "Troca de capítulo", "无缝衔接": "Contínuo", "上拉切章": "Puxar", "手动换章": "Manual",
      "界面语言": "Idioma da interface", "显示语言": "Idioma de exibição",
      "阅读语言与离线词典": "Idiomas & Dicionários offline",
      "原文语言": "Idioma original", "译文语言": "Idioma destino", "下载此离线词典": "Baixar dicionário",
      "删除词典": "Remover", "管理已安装 / 全部词典": "Gerenciar dicionários", "已安装": "Instalado", "内置": "Integrado", "全部": "Todos",
      "离线翻译": "Tradução IA offline", "上下文单词解释": "IA contextual", "整句翻译风格": "Estilo de tradução",
      "云端 AI · 可选": "IA na nuvem · Opcional", "语音与朗读": "Voz e leitura", "阅读外观": "Aparência",
      "数据与备份": "Dados e backup", "隐私与联网说明": "Privacidade", "界面语言已切换": "Idioma atualizado",
      "逐句翻译": "Traduzir parágrafo", "翻译整句": "Traduzir frase", "＋ 生词本": "+ Vocab", "复制": "Copiar",
    },
    ru: {
      "书架": "Полка", "收藏": "Избранное", "词单": "Словарь", "设置": "Настройки", "关闭": "Закрыть",
      "返回书架": "На полку", "搜索书架": "Поиск книг", "正在阅读": "Читаю сейчас", "全部书籍": "Все книги",
      "＋ 导入": "+ Импорт", "＋ 导入书籍": "+ Импорт книги", "开始阅读": "Читать", "继续阅读": "Продолжить",
      "原文阅读": "Чтение", "双语学习": "Билингва", "沉浸听读": "Аудио", "目录": "Оглавление", "Aa 排版": "Aa Шрифт",
      "♧ 书签": "Закладка", "纸色主题": "Тема бумаги", "字号": "Размер", "行距": "Интервал",
      "换章模式": "Смена глав", "无缝衔接": "Плавно", "上拉切章": "Потянуть", "手动换章": "Вручную",
      "界面语言": "Язык интерфейса", "显示语言": "Язык отображения",
      "阅读语言与离线词典": "Языки книг и офлайн-словари",
      "原文语言": "Язык оригинала", "译文语言": "Язык перевода", "下载此离线词典": "Скачать словарь",
      "删除词典": "Удалить", "管理已安装 / 全部词典": "Все словари", "已安装": "Установлен", "内置": "Встроен", "全部": "Все",
      "离线翻译": "Офлайн ИИ-перевод", "上下文单词解释": "Контекстный ИИ", "整句翻译风格": "Стиль перевода",
      "云端 AI · 可选": "Облачный ИИ", "语音与朗读": "Озвучка", "阅读外观": "Внешний вид",
      "数据与备份": "Данные и резерв", "隐私与联网说明": "Конфиденциальность", "界面语言已切换": "Язык интерфейса изменён",
      "逐句翻译": "Перевести абзац", "翻译整句": "Перевести фразу", "＋ 生词本": "+ В словарь", "复制": "Копировать",
    },
    ar: {
      "书架": "المكتبة", "收藏": "المحفوظات", "词单": "المفردات", "设置": "الإعدادات", "关闭": "إغلاق",
      "返回书架": "العودة", "搜索书架": "بحث في المكتبة", "正在阅读": "أقرأ الآن", "在读书桌": "طاولة القراءة", "书桌": "طاولة", "平铺": "شبكة", "全部书籍": "كل الكتب",
      "＋ 导入": "+ استيراد", "＋ 导入书籍": "+ استيراد كتاب", "公版书源": "كتب مجانية", "书桌尚空": "المكتبة فارغة", "开始阅读": "ابدأ القراءة", "继续阅读": "متابعة القراءة",
      "原文阅读": "قراءة", "双语学习": "ثنائي اللغة", "沉浸听读": "استماع", "目录": "الفهرس", "章节目录": "فهرس الفصول", "Aa 排版": "Aa التنسيق",
      "♧ 书签": "علامة", "书签": "العلامات", "纸色主题": "لون الورق", "素纸白": "أبيض عاجي", "古籍黄": "ورق عتيق", "竹青绿": "أخضر هادئ", "深橄榄": "زيتوني داكن",
      "字号": "حجم الخط", "行距": "تباعد الأسطر", "换章模式": "تبديل الفصول", "无缝衔接": "سلس", "上拉切章": "سحب لأعلى", "手动换章": "يدوي",
      "‹ 上一章": "‹ السابق", "下一章 ›": "التالي ›", "— 全书完 —": "— نهاية الكتاب —",
      "↓ 继续下滑衔接下一章": "↓ مرّر للأسفل للانتقال للفصل التالي", "↑ 上拉进入下一章": "↑ اسحب للأعلى للفصل التالي",
      "界面语言": "لغة الواجهة", "显示语言": "لغة العرض",
      "支持 17 种全球与东南亚常用界面语言，自动跟随系统或手动切换。": "يدعم 17 لغة عالمية وآسيوية — تلقائي حسب النظام أو اختيار يدوي.",
      "阅读语言与离线词典": "لغات الكتب والقواميس دون إنترنت",
      "支持 30 语种任意方向互译；选择原文与译文语言后，自动匹配对应离线词典按需下载。": "ترجمة بين 36 لغة في أي اتجاه. اختر اللغة الأصلية ولغة الترجمة لتنزيل القاموس المناسب.",
      "原版书语言与译文": "لغة الكتاب والترجمة", "原文语言": "اللغة الأصلية", "译文语言": "لغة الترجمة",
      "下载此离线词典": "تنزيل القاموس دون إنترنت", "下载中…": "جارٍ التنزيل…", "取消下载": "إلغاء التنزيل",
      "删除词典": "حذف القاموس", "管理已安装 / 全部词典": "إدارة كل القواميس", "离线词典管理": "القواميس دون إنترنت",
      "已安装": "مثبّت", "内置": "مدمج", "全部": "الكل", "导入自定义词库": "استيراد قاموس مخصص",
      "离线翻译": "الترجمة بالذكاء المحلي", "上下文单词解释": "الذكاء السياقي للكلمات", "整句翻译风格": "أسلوب الترجمة",
      "云端 AI · 可选": "ذكاء سحابي · اختياري", "语音与朗读": "الصوت والقراءة", "阅读外观": "مظهر القراءة",
      "数据与备份": "البيانات والنسخ الاحتياطي", "离线翻译磁盘库": "ذاكرة الترجمة المحلية", "隐私与联网说明": "الخصوصية والشبكة", "界面语言已切换": "تم تغيير لغة الواجهة",
      "导出完整备份": "تصدير نسخة احتياطية", "恢复备份": "استعادة النسخة", "▶ 播放": "▶ تشغيل", "Ⅱ 暂停": "Ⅱ إيقاف مؤقت", "朗读": "استماع", "自动翻页": "تمرير تلقائي",
      "译": "ترجم", "逐句翻译": "ترجمة الفقرة", "翻译整句": "ترجمة الجملة", "整句翻译": "ترجمة الجملة", "重译": "إعادة الترجمة", "编辑": "تعديل",
      "＋ 生词本": "+ للمفردات", "✓ 生词本": "✓ محفوظ", "✎ 标记": "✎ تمييز", "复制": "نسخ", "语境AI": "ذكاء سياقي",
      "♡ 收藏单词": "♡ حفظ الكلمة", "♡ 收藏句子": "♡ حفظ الجملة", "♥ 取消收藏": "♥ محفوظ", "写笔记": "ملاحظة",
    },
  };

  const PATTERNS = [
    [/^换章模式：(.+)$/, { en: (m) => "Chapter mode: " + translateStr(m[1], "en"), ja: (m) => "章の切替：" + translateStr(m[1], "ja"), ko: (m) => "챕터 전환: " + translateStr(m[1], "ko"), es: (m) => "Modo: " + translateStr(m[1], "es") }],
    [/^浮窗不透明度 · (\d+)%$/, { en: (m) => "Popup Opacity · " + m[1] + "%", ja: (m) => "不透明度 · " + m[1] + "%", ko: (m) => "팝업 불투명도 · " + m[1] + "%", es: (m) => "Opacidad · " + m[1] + "%" }],
    [/^已安装离线词典（(\d+)\s*\/\s*(\d+)）：(.*)$/, { en: (m) => "Installed dictionaries (" + m[1] + " / " + m[2] + "): " + m[3], ja: (m) => "インストール済み辞書（" + m[1] + " / " + m[2] + "）：" + m[3], ko: (m) => "설치된 사전 (" + m[1] + " / " + m[2] + "): " + m[3], es: (m) => "Diccionarios instalados (" + m[1] + " / " + m[2] + "): " + m[3] }],
    [/^([\d,]+)\s*词条 · ([\d,]+)\s*义项 · 下载 (.+?) \/ 解压 (.+)$/, { en: (m) => m[1] + " entries · " + m[2] + " senses · " + m[3] + " dl / " + m[4] + " disk", ja: (m) => m[1] + "語 · " + m[2] + "義項 · DL " + m[3] + " / " + m[4], ko: (m) => m[1] + " 표제어 · " + m[2] + " 뜻 · " + m[3] + " / " + m[4], es: (m) => m[1] + " entradas · " + m[2] + " acepciones · " + m[3] + " / " + m[4] }],
    [/^([\d,]+)\s*词条 · ([\d,]+)\s*义项 · 永久离线$/, { en: (m) => m[1] + " entries · " + m[2] + " senses · Offline", ja: (m) => m[1] + "語 · " + m[2] + "義項 · オフライン", ko: (m) => m[1] + " 표제어 · " + m[2] + " 뜻 · 오프라인", es: (m) => m[1] + " entradas · " + m[2] + " acepciones · Offline" }],
    [/^尚未下载「(.+?)」（约 (\d+) MB，([\d,]+) 词条），下载后即可永久离线查词。$/, { en: (m) => '"' + m[1] + '" (~' + m[2] + " MB, " + m[3] + " entries) is not installed yet. Download for offline lookup.", ja: (m) => "「" + m[1] + "」（約 " + m[2] + " MB・" + m[3] + "語）は未インストールです。", ko: (m) => "'" + m[1] + "' (~" + m[2] + " MB, " + m[3] + " 표제어)이 설치되지 않았습니다.", es: (m) => '"' + m[1] + '" (~' + m[2] + " MB, " + m[3] + " entradas) no está instalado." }],
    [/^下载(.+离线词典)$/, { en: (m) => "Download " + m[1], ja: (m) => m[1] + "をダウンロード", ko: (m) => m[1] + " 다운로드", es: (m) => "Descargar " + m[1] }],
    [/^未安装(.+)$/, { en: (m) => "Not installed: " + m[1], ja: (m) => "未インストール：" + m[1], ko: (m) => "미설치: " + m[1], es: (m) => "No instalado: " + m[1] }],
    [/^(\d+)\s*条离线译文已持久化存储在设备应用磁盘（SQLite）；.*$/, { en: (m) => m[1] + " offline translations cached on disk (SQLite).", ja: (m) => m[1] + " 件の訳文がローカルにキャッシュされています。", ko: (m) => m[1] + "개의 오프라인 번역이 로컬에 캐시되었습니다.", es: (m) => m[1] + " traducciones en caché local (SQLite)." }],
    [/^第 (\d+) \/ (\d+) 章 · 已读 (\d+)%$/, { en: (m) => "Ch. " + m[1] + " / " + m[2] + " · " + m[3] + "%", ja: (m) => "第 " + m[1] + " / " + m[2] + " 章 · " + m[3] + "%", ko: (m) => m[1] + " / " + m[2] + "장 · " + m[3] + "%", es: (m) => "Cap. " + m[1] + " / " + m[2] + " · " + m[3] + "%" }],
    [/^第 (\d+) \/ (\d+) 章$/, { en: (m) => "Ch. " + m[1] + " / " + m[2], ja: (m) => "第 " + m[1] + " / " + m[2] + " 章", ko: (m) => m[1] + " / " + m[2] + "장", es: (m) => "Cap. " + m[1] + " / " + m[2] }],
    [/^(\d+)\s*本$/, { en: (m) => m[1] + (m[1] === "1" ? " book" : " books"), ja: (m) => m[1] + " 冊", ko: (m) => m[1] + "권", es: (m) => m[1] + (m[1] === "1" ? " libro" : " libros") }],
    [/^共 (\d+) 章$/, { en: (m) => m[1] + " chapters", ja: (m) => "全 " + m[1] + " 章", ko: (m) => "총 " + m[1] + "장", es: (m) => m[1] + " capítulos" }],
    [/^(\d+) 个章节 · 进度 (\d+)%$/, { en: (m) => m[1] + " chapters · " + m[2] + "%", ja: (m) => m[1] + " 章 · " + m[2] + "%", ko: (m) => m[1] + "장 · " + m[2] + "%", es: (m) => m[1] + " capítulos · " + m[2] + "%" }],
    [/^(\d+) 个词条$/, { en: (m) => m[1] + " entries", ja: (m) => m[1] + " 語", ko: (m) => m[1] + "개 항목", es: (m) => m[1] + " entradas" }],
    [/^《(.+)》已加入书架$/, { en: (m) => '"' + m[1] + '" added to shelf', ja: (m) => "『" + m[1] + "』を追加しました", ko: (m) => "'" + m[1] + "' 추가됨", es: (m) => '"' + m[1] + '" añadido' }],
    [/^提示：该原文语种已有「(.+?)（(.+?)）」.*$/, { en: (m) => "Tip: '" + m[2] + "' dictionary is available in Manage All Dictionaries.", ja: (m) => "ヒント：「" + m[2] + "」辞書が一覧にあります。", ko: (m) => "팁: '" + m[2] + "' 사전이 전체 목록에 있습니다.", es: (m) => "Sugerencia: '" + m[2] + "' disponible en Gestionar diccionarios." }],
  ];

  const LANG_INDEX = { en: 0, ja: 1, ko: 2, es: 3 };
  let setting = "auto";
  let effective = "zh";
  let observer = null;
  let applying = false;

  function detectSystemLang() {
    let raw = "";
    try {
      if (window.Android && typeof window.Android.getSystemLanguage === "function") {
        raw = String(window.Android.getSystemLanguage() || "");
      }
    } catch (_) {}
    if (!raw && typeof navigator !== "undefined") {
      raw =
        (Array.isArray(navigator.languages) && navigator.languages[0]) ||
        navigator.language ||
        "";
    }
    const low = raw.toLowerCase();
    if (!low) return "zh";
    if (low.startsWith("zh-tw") || low.startsWith("zh-hk") || low.startsWith("zh-hant")) return "zh-TW";
    if (low.startsWith("zh")) return "zh";
    const base = low.split("-")[0];
    if (base === "fil") return "tl";
    if (base === "in") return "id";
    if (SUPPORTED.includes(base)) return base;
    return "en";
  }

  function resolve(pref) {
    if (SUPPORTED.includes(pref)) return pref;
    return detectSystemLang();
  }

  function translateStr(raw, lang) {
    if (!raw || lang === "zh") return raw;
    const trimmed = raw.trim();
    if (!trimmed) return raw;
    // 1. Check EXTRA language pack first (vi, th, id, ms, tl, my, zh-TW, fr, de, pt, ru, ar)
    if (EXTRA[lang] && Object.prototype.hasOwnProperty.call(EXTRA[lang], trimmed)) {
      return raw.replace(trimmed, EXTRA[lang][trimmed]);
    }
    // 2. Check primary 4-lang table (or fall back to English for EXTRA languages, never leaking Chinese!)
    if (Object.prototype.hasOwnProperty.call(DICT, trimmed)) {
      const idx = LANG_INDEX[lang];
      if (idx !== undefined && DICT[trimmed][idx]) {
        return raw.replace(trimmed, DICT[trimmed][idx]);
      }
      if (lang !== "zh-TW" && DICT[trimmed][0]) {
        return raw.replace(trimmed, DICT[trimmed][0]);
      }
    }
    // 3. Parameterized patterns (with English fallback for EXTRA languages)
    for (const [re, handlers] of PATTERNS) {
      const m = trimmed.match(re);
      if (m) {
        const fn = handlers[lang] || (lang !== "zh-TW" ? handlers.en : null);
        if (fn) return raw.replace(trimmed, fn(m));
      }
    }
    return raw;
  }

  const SKIP_SELECTOR =
    ".sentence, .word, .quote, .translation-value, .dictionary-meaning, .related-phrase, .license-text, .desk-book-title, .book-title, .toc-title, .chapter-heading, .chapter-divider, .chapter-footer-sub, .dict-pack-native, pre, code, textarea";

  function shouldSkip(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.hasAttribute("data-i18n-skip")) return true;
    return !!el.closest(SKIP_SELECTOR);
  }

  function localizeElement(root) {
    if (!root || effective === "zh") return;
    if (applying) return;
    applying = true;
    try {
      const walker = document.createTreeWalker(
        root,
        NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
        null,
      );
      let node;
      while ((node = walker.nextNode())) {
        if (node.nodeType === 1) {
          if (shouldSkip(node)) continue;
          for (const attr of ["placeholder", "aria-label", "title"]) {
            const val = node.getAttribute(attr);
            if (!val) continue;
            const origKey = "data-i18n-orig-" + attr;
            const orig = node.getAttribute(origKey) || val;
            const next = translateStr(orig, effective);
            if (next !== val) {
              if (!node.hasAttribute(origKey)) node.setAttribute(origKey, orig);
              node.setAttribute(attr, next);
            }
          }
        } else if (node.nodeType === 3) {
          const parent = node.parentElement;
          if (!parent || shouldSkip(parent)) continue;
          const val = node.nodeValue;
          if (!val || !/[\u4e00-\u9fff]/.test(val)) continue;
          const next = translateStr(val, effective);
          if (next !== val) {
            node.nodeValue = next;
          }
        }
      }
    } finally {
      applying = false;
    }
  }

  function startObserver() {
    if (observer || typeof MutationObserver !== "function") return;
    observer = new MutationObserver((mutations) => {
      if (effective === "zh" || applying) return;
      for (const m of mutations) {
        if (m.type === "childList") {
          for (const added of m.addedNodes) {
            if (added.nodeType === 1) localizeElement(added);
            else if (added.nodeType === 3 && added.parentElement && !shouldSkip(added.parentElement)) {
              const v = added.nodeValue;
              if (v && /[\u4e00-\u9fff]/.test(v)) {
                const next = translateStr(v, effective);
                if (next !== v) added.nodeValue = next;
              }
            }
          }
        } else if (m.type === "characterData") {
          const t = m.target;
          if (t && t.parentElement && !shouldSkip(t.parentElement)) {
            const v = t.nodeValue;
            if (v && /[\u4e00-\u9fff]/.test(v)) {
              const next = translateStr(v, effective);
              if (next !== v) t.nodeValue = next;
            }
          }
        }
      }
    });
    const root = document.body || document.documentElement;
    if (root) {
      observer.observe(root, { childList: true, subtree: true, characterData: true });
    }
  }

  function applyStaticNav() {
    const navMap = { library: "书架", collections: "收藏", lists: "词单", settings: "设置" };
    document.querySelectorAll("#nav button[data-view] span").forEach((span) => {
      const base = navMap[span.parentElement.dataset.view];
      if (base) span.textContent = translateStr(base, effective);
    });
    const brand = document.getElementById("brand");
    if (brand) brand.setAttribute("aria-label", translateStr("返回书架", effective));
    const search = document.getElementById("shelfSearch");
    if (search) search.setAttribute("aria-label", translateStr("搜索书架", effective));
    const closeBtn = document.getElementById("closeSheet");
    if (closeBtn) closeBtn.setAttribute("aria-label", translateStr("关闭", effective));
  }

  function setLang(pref) {
    setting = pref === "auto" || SUPPORTED.includes(pref) ? pref : "auto";
    effective = resolve(setting);
    if (document.documentElement) {
      document.documentElement.lang = HTML_LANG[effective] || "en";
      document.documentElement.dir = effective === "ar" ? "rtl" : "ltr";
    }
    startObserver();
    applyStaticNav();
    if (effective !== "zh") {
      localizeElement(document.body);
    }
    return effective;
  }

  function defaultTargetForSystem() {
    const sys = detectSystemLang();
    if (sys === "zh") return "zh-CN";
    if (sys === "zh-TW") return "zh-TW";
    return sys;
  }

  window.LumaI18n = {
    UI_LANG_OPTIONS,
    setLang,
    getLang: () => setting,
    getEffectiveLang: () => effective,
    detectSystemLang,
    defaultTargetForSystem,
    t: (text) => translateStr(text, effective),
    localizeTree: localizeElement,
  };
})();
