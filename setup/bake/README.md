# 간접광 굽기 순서
1. entry-dev.js로 개발용 엔진을 묶어 테스트 사이트에 올린다
2. export.py: 브라우저에서 정적인 방(room.glb)과 조명(lights.json)을 내보낸다
3. bake.py 1024 256: Blender(pip install bpy)로 간접광을 굽는다 (2코어 약 4분)
4. post.py: 노이즈 제거 후 img/bake/lm.webp, gltf-transform quantize로 img/bake/room_lm.glb
방의 모양(벽·카운터·선반 위치)을 바꾸면 다시 구워야 한다.

창밖 사진: Unsplash(무료 라이선스) photo-1678649361912-c73aa0be18a1 (서울, 블루 아워)
실사 모델: Poly Haven(CC0) modern_arm_chair_01, potted_plant_02, potted_plant_04, brass_vase_01

커튼: curtain_sim.py(Blender 천 시뮬레이션, 고리를 레일 따라 밀며 닫힘·⅓·⅔·열림 4단계 저장) → curtain_export.py(모프 타깃 glb) → gltf-transform quantize → img/m/curtain.glb
