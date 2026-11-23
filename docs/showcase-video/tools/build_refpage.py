# 쇼케이스 사례집 페이지를 만든다 — reference/frames의 프레임을 data URI로 넣는다.
import base64, glob, os, html

os.chdir(os.path.join(os.path.dirname(__file__), ".."))

def img(vid, t):
    p = f"reference/frames/{vid}_{t:05.1f}.jpg"
    b = base64.b64encode(open(p, "rb").read()).decode()
    m, s = int(t // 60), t % 60
    return f'<figure><img src="data:image/jpeg;base64,{b}" alt="{vid} {m}:{s:04.1f}" loading="lazy"><figcaption>{m}:{s:04.1f}</figcaption></figure>'

V = [
  ("UTubvRLX2j4", "Claude", "Introducing Personal Finance in Claude", "1:32", [6, 18, 25.5, 36, 63, 79.5], "가장 가까운 사례", [
    "앱 창이 한 번도 나오지 않습니다. 대화 말풍선만 크림색 바탕이나 실제 장소 사진 위에 띄웁니다.",
    "결과 카드(지출 분류 · 월별 달력 · 호텔 목록)는 바탕 한가운데 혼자 크게 놓입니다.",
    "장마다 세리프 문장 한 줄이 쉬어 가는 박자를 만듭니다. 「Ask it the way you'd say it」 「Play out scenarios」.",
    "한 가족의 로마 여행이라는 이야기 하나로 기능을 엮고, 「Personal finance is now personal」과 로고로 끝냅니다."]),
  ("YUYeHMsqbmY", "Claude", "Introducing Claude Meetings", "1:03", [12, 31.5, 43.5, 55.5], "", [
    "실제 화상 회의로 상황을 열고, 음성 요청을 말풍선 하나로 크게 보여 줍니다.",
    "결과물(화이트보드의 포스트잇)이 정리되는 모습이 장면의 주인공입니다.",
    "끝 문장은 첫 단어만 바뀝니다. Sync → Sort → Work at the speed of thought."]),
  ("o5Ur1pm4oDA", "Google Workspace", "Create faster with Gemini in Google Workspace", "1:15", [3, 7.5, 13.5, 30, 42], "", [
    "큰 문장이 타이핑 커서와 함께 써지고, 단어 사이에 앱 아이콘이 박힙니다. 「Now [Drive] you [Docs] can ask」.",
    "build · discover · create · design이 세로로 도는 동사 바퀴가 장을 나눕니다.",
    "입력창 하나를 화면 폭만큼 키우고, 결과 조각(메일 · 문서 칩)이 그 둘레에 떠오릅니다.",
    "프롬프트 카드를 원근으로 기울여 띄우고, 화면 가장자리에 브랜드 빛을 둡니다."]),
  ("_fuimO6ErKI", "Google", "Welcome to the Gemini era", "1:01", [3, 7.5, 10.5, 40.5], "", [
    "검색창 · 응답 말풍선 같은 UI 조각을 화면 가득 채웁니다.",
    "사람과 손, 휴대폰이 나오는 실사 장면과 번갈아 끊습니다.",
    "로고의 별 모양을 빛과 형태로 바꿔 가며 장면을 잇습니다."]),
  ("S92KX8-Hmlc", "Notion", "Introducing the new Notion AI", "0:57", [4.5, 13.5, 25.5, 45], "", [
    "진한 단색 면(파랑 · 빨강 · 노랑)마다 기능 하나를 맡깁니다.",
    "「One AI tool to [칩]」처럼 문장은 그대로 두고 칩만 바뀝니다.",
    "UI 창은 작게 두고, 옆에 얼굴 아이콘을 크게 둡니다.",
    "「Think it. Make it.」과 로고로 끝냅니다."]),
  ("OMJo7BpTzmM", "Microsoft", "Supercharge productivity with Microsoft 365 Copilot", "0:44", [3, 12, 37.5], "", [
    "햇빛이 드는 실내 공간에 UI 창을 기울여 띄우고 그림자를 줍니다.",
    "창은 겹겹이 깊이를 두고, 카메라가 그 사이를 지나갑니다.",
    "「Copilot is the UI for AI at work」 한 문장과 로고로 끝냅니다."]),
  ("6dIwFoQ0eVg", "Linear", "Introducing Linear Releases", "0:30", [4.5, 9, 13.5], "", [
    "제품 데이터를 추상 그래픽으로 바꿉니다. 갈라졌다 한 점으로 모이는 선이 릴리스입니다.",
    "어두운 공간에 기울인 UI 판을 겹쳐 띄웁니다.",
    "문장은 타자기처럼 한 글자씩 찍힙니다."]),
  ("6xJWQRVl9nw", "Framer", "All Design, No Code, Real Websites", "0:37", [0.5, 3, 15, 33], "웹사이트 생성 · 배포", [
    "버튼, 내비게이션 같은 부품이 하나씩 만들어지며 사이트가 조립됩니다.",
    "만들어진 사이트들을 벽처럼 채워 양을 보여 줍니다.",
    "마지막 조작은 「Publish」 버튼 한 번이고, 바로 로고로 넘어갑니다."]),
  ("n5Vwrj1gEWs", "The Browser Company", "Arc 1.0 | Everything or nothing", "0:35", [9, 24, 27], "", [
    "발명품들의 「v1.0」 기록 영상을 몽타주로 이어 감정을 쌓습니다.",
    "세리프 단어 하나씩(「can mean」 「nothing」)으로 문장을 끊어 말합니다.",
    "제품 화면은 마지막에 잠깐 나오고 「Today」 「download now」로 끝냅니다."]),
  ("546ufMY7488", "Apple", "Apple Intelligence | Privacy", "4:06", [70, 120, 208], "개념 그림", [
    "발표자가 진행하는 키노트 영상이지만, 사이에 넣는 그림이 기준이 됩니다.",
    "사람을 가운데 두고 앱과 맥락이 둘레를 도는 네트워크로 개인 맥락을 그립니다.",
    "기기 윤곽에 빛을 두르고, 핵심 문장은 큰 파란 글씨로 띄웁니다."]),
]

cards = []
for vid, ch, title, dur, ts, tag, notes in V:
    tagh = f'<span class="tag">{html.escape(tag)}</span>' if tag else ""
    cards.append(f'''<article class="ref" id="v-{vid}">
  <header><p class="ch">{html.escape(ch)} · {dur}</p><h3><a href="https://www.youtube.com/watch?v={vid}" target="_blank" rel="noopener">{html.escape(title)}</a>{tagh}</h3></header>
  <div class="frames">{''.join(img(vid, t) for t in ts)}</div>
  <ul>{''.join(f"<li>{html.escape(n)}</li>" for n in notes)}</ul>
</article>''')

page = open("tools/refpage.template.html", encoding="utf-8").read().replace("<!--CARDS-->", "\n".join(cards))
open("reference/showcase-references.html", "w", encoding="utf-8").write(page)
print("ok", os.path.getsize("reference/showcase-references.html") // 1024, "KB")
