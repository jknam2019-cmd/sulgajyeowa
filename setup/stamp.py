# 올리기 전에 실행: 버전 도장을 새로 찍어 휴대폰이 예전 파일을 붙잡고 있지 않게 한다
import re, datetime, os
os.chdir(os.path.join(os.path.dirname(__file__), ".."))
V = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d%H%M")
s = open("index.html", encoding="utf-8").read()
s = re.sub(r'(<script src="[^"?]+\.js)\?v=[^"]*(")', r"\g<1>?v=" + V + r"\2", s)
s = re.sub(r'window\.HB_V="[^"]*"', 'window.HB_V="' + V + '"', s)
open("index.html", "w", encoding="utf-8").write(s); open("version.txt", "w").write(V + "\n"); print(V)
