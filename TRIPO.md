# 夜港協議｜Tripo 素材

用 Tripo Studio 的 Text to 3D 分開生成每個物件。選 Clean Topology，匯出含 PBR 貼圖的單一 GLB。生成後保存 Studio 作品連結或用量截圖，方便 Game Jam 的使用證明。

| 素材 | 建議檔名 | 目標三角面 | 英文提示詞 |
| --- | --- | --- | --- |
| 防衛機 | drone.glb | 6,000–10,000 | Single original sci-fi quadruped security drone for a flooded industrial port, four angular robotic legs, armored gunmetal chassis, narrow vermilion sensor strip, compact silhouette, realistic worn PBR metal, neutral standing pose, isolated object, no pedestal, no text |
| 貨櫃 | container.glb | 1,000–3,000 | Single weathered industrial cargo container, rectangular shape, teal-blue corrugated steel, burnt orange corrosion around the edges, closed doors, slightly worn industrial details, PBR material, isolated single object, no floor, no decals or logos |
| 中繼站 | relay.glb | 3,000–6,000 | Single waist-high sci-fi signal relay station, bolted octagonal pedestal, compact graphite metal enclosure and cyan cabling, flat top to support a separate glowing crystal, worn PBR surfaces, isolated game prop, no floor or signs |
| 脈衝步槍 | rifle.glb | 5,000–10,000 | Single original fictional sci-fi pulse blaster for a first-person video game, compact graphite body, cyan energy strips, chunky futuristic design, high clarity silhouette, worn PBR metal, isolated complete prop, no hands, no text |
| 電磁手槍 | sidearm.glb | 3,000–6,000 | Single original fictional compact electromagnet sidearm for a first-person video game, dark graphite plating, subtle amber energy strip, angular futuristic frame, worn PBR surfaces, isolated complete prop, no hands, no text |

先嘗試 1024 px 貼圖。第一人稱主要武器可用 2048 px，再實測手機幀率。角色可以附一段 GLB 行走動畫。先匯出未壓縮的標準 GLB，以便直接載入。

把模型放進 `dist/assets/`，在 `dist/models.json` 對應欄位填上 `{"file":"./assets/drone.glb","yaw":0}`。`yaw` 單位為度，防衛機正面應朝 +Z，兩把武器的前端應朝 −Z，貨櫃長度沿 Z。模型會統一縮放以適應既有碰撞區域。WebGL 2 模式顯示 GLB 模型，Canvas 相容模式顯示內建代理模型。
