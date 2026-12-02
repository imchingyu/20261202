class FloatingParkScene { // 管理漂浮島嶼公園的 Three.js 場景、物件與動畫。
  constructor() { // 建立場景、攝影機、燈光、平台與行動人物。
    this.viewSize = 25; // 設定目前相機與場景中心的觀看距離。
    this.azimuth = THREE.MathUtils.degToRad(35); // 設定相機初始水平環繞角度。
    this.elevationDegrees = 32; // 設定相機初始俯視角度。
    this.isDragging = false; // 記錄左鍵是否正按住以旋轉相機。
    this.lastPointerX = 0; // 記錄上一次滑鼠水平位置以計算旋轉量。
    this.elapsed = 0; // 記錄經過時間，供人物往返動畫計算使用。
    this.scene = new THREE.Scene(); // 建立 Three.js 場景。
    this.scene.background = new THREE.Color(0x91d9e8); // 設定天空與水面相襯的淡藍背景。
    this.scene.fog = new THREE.Fog(0x91d9e8, 35, 90); // 以淡藍霧氣柔化遠處景物。
    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 160); // 建立透視攝影機。
    this.cameraFocus = new THREE.Vector3(0, 0.45, 0); // 設定攝影機平滑跟隨的初始焦點。
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); // 建立抗鋸齒 WebGL 渲染器。
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // 限制像素比例，平衡清晰度與效能。
    this.renderer.setSize(window.innerWidth, window.innerHeight); // 將渲染畫布設定為視窗大小。
    this.renderer.shadowMap.enabled = true; // 啟用物件陰影。
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; // 使用柔和的陰影濾鏡。
    this.renderer.outputColorSpace = THREE.SRGBColorSpace; // 使用正確的螢幕色彩空間。
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; // 套用柔和的電影色調映射。
    this.renderer.toneMappingExposure = 1.12; // 微調曝光，保留明亮的公園色彩。
    document.body.appendChild(this.renderer.domElement); // 將 Three.js 畫布加入網頁。
    this.people = []; // 儲存會在平台間往返移動的人物。
    this.walkableSurfaces = []; // 儲存可供玩家點擊移動的平台與橋面。
    this.obstacles = []; // 儲存樹木、長椅與路燈等玩家碰撞障礙。
    this.waypoints = []; // 儲存五個可集章地點與其場景物件。
    this.stampedCount = 0; // 記錄玩家已完成的集章數量。
    this.isComplete = false; // 記錄五個地點是否全部完成。
    this.selectedWaypoint = null; // 儲存目前選取並顯示介紹的地點。
    this.playerTarget = null; // 儲存玩家目前要前往的位置。
    this.playerGait = 0; // 記錄玩家步行動畫的相位。
    this.playerName = '小島旅人'; // 設定玩家角色的預設暱稱。
    this.playerSettings = { shirtColor: 0xe67855, hairColor: 0x493729, hasHat: false, hasBackpack: false, hasPet: false }; // 設定玩家角色的初始外觀。
    this.raycaster = new THREE.Raycaster(); // 建立滑鼠點擊地圖時使用的射線。
    this.dragStart = null; // 記錄相機拖曳或地圖點擊的起點。
    this.addLighting(); // 加入環境光與產生陰影的主光源。
    this.addWater(); // 建立包圍平台的淡藍色水面。
    this.addPlatforms(); // 建立三座方形平台、橋梁與公園設施。
    this.addWaypoints(); // 在平台上建立五個橘色集章圓圈。
    this.addPeople(); // 建立行人與腳踏車騎士。
    this.setPlayerProfile(this.playerSettings); // 建立可由玩家設定外觀的主角。
    this.player.object.position.set(-7, 0.69, 0); // 將玩家放在左側平台的起始位置。
    this.setViewSize(this.viewSize); // 設定右上方斜俯視的初始相機位置。
    this.resize(); // 同步設定初始畫布與攝影機比例。
    this.bindCameraControls(); // 註冊游標俯仰與左鍵拖曳旋轉事件。
  } // 結束場景建構程序。
  material(color, roughness = 0.82) { // 建立外觀柔和且帶有低多邊形質感的材質。
    return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02, flatShading: true }); // 回傳標準材質。
  } // 結束材質建立程序。
  box(width, height, depth, color, x, y, z, parent = this.scene, castShadow = true) { // 建立並放置方塊造型物件。
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), this.material(color)); // 建立方塊網格。
    mesh.position.set(x, y, z); // 設定物件所在位置。
    mesh.castShadow = castShadow; // 設定物件是否投射陰影。
    mesh.receiveShadow = true; // 讓物件表面接收其他物件的陰影。
    parent.add(mesh); // 將物件加入指定的場景或群組。
    return mesh; // 回傳物件，供呼叫端調整旋轉等屬性。
  } // 結束方塊建立程序。
  cylinder(radiusTop, radiusBottom, height, color, x, y, z, segments = 8, parent = this.scene) { // 建立低多邊形圓柱物件。
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), this.material(color)); // 建立圓柱網格。
    mesh.position.set(x, y, z); // 設定圓柱所在位置。
    mesh.castShadow = true; // 讓圓柱投射柔和陰影。
    mesh.receiveShadow = true; // 讓圓柱表面接收陰影。
    parent.add(mesh); // 將圓柱加入指定的場景或群組。
    return mesh; // 回傳圓柱網格。
  } // 結束圓柱建立程序。
  sphere(radius, color, x, y, z, parent = this.scene, detail = 1) { // 建立低面數球體或多面體球冠。
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, detail), this.material(color)); // 使用二十面體幾何呈現多面球。
    mesh.position.set(x, y, z); // 設定球體所在位置。
    mesh.castShadow = true; // 讓球體投射柔和陰影。
    mesh.receiveShadow = true; // 讓球體表面接收陰影。
    parent.add(mesh); // 將球體加入指定的場景或群組。
    return mesh; // 回傳球體網格。
  } // 結束球體建立程序。
  addLighting() { // 使用柔和環境光與斜射陽光照亮整座公園。
    const skyLight = new THREE.HemisphereLight(0xe8fbff, 0x87927c, 2.05); // 加入天空色與地面色混合的半球光。
    this.scene.add(skyLight); // 將半球光加入場景。
    const sun = new THREE.DirectionalLight(0xfff1d0, 3.2); // 建立暖色調的方向光。
    sun.position.set(-11, 20, 13); // 讓陽光從畫面左上方向下照射。
    sun.castShadow = true; // 啟用方向光的陰影。
    sun.shadow.mapSize.set(2048, 2048); // 提高陰影貼圖解析度。
    sun.shadow.camera.left = -24; // 設定陰影攝影機左側範圍。
    sun.shadow.camera.right = 24; // 設定陰影攝影機右側範圍。
    sun.shadow.camera.top = 24; // 設定陰影攝影機上側範圍。
    sun.shadow.camera.bottom = -24; // 設定陰影攝影機下側範圍。
    sun.shadow.camera.near = 1; // 設定陰影攝影機近裁切距離。
    sun.shadow.camera.far = 55; // 設定陰影攝影機遠裁切距離。
    sun.shadow.normalBias = 0.035; // 減少接觸面陰影的瑕疵。
    sun.shadow.radius = 5; // 柔化方向光投下的陰影邊緣。
    this.scene.add(sun); // 將主光源加入場景。
  } // 結束燈光設定程序。
  addWater() { // 建立延伸至遠方的平靜淡藍色水面。
    const water = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), this.material(0x79cddd, 0.46)); // 建立大型水面平面。
    water.rotation.x = -Math.PI / 2; // 將平面轉為水平朝上的方向。
    water.position.y = -0.45; // 將水面置於漂浮平台下方。
    water.receiveShadow = true; // 讓水面承接島嶼投下的陰影。
    this.scene.add(water); // 將水面加入場景。
  } // 結束水面建立程序。
  addStripedSides(centerX, centerZ, size, baseY, height) { // 在方形平台四側排列黃黑斜紋警示條。
    const count = Math.floor(size / 0.48); // 依平台邊長計算斜紋數量。
    for (let side = 0; side < 4; side += 1) { // 逐一處理平台的四個側面。
      for (let index = 0; index < count; index += 1) { // 沿著側面排列交錯色條。
        const offset = -size / 2 + (index + 0.5) * size / count; // 計算每條斜紋在側面的水平位置。
        const color = index % 2 === 0 ? 0xf4c842 : 0x28343a; // 交替使用黃色與深灰黑色。
        const stripe = this.box(0.24, height + 0.1, 0.055, color, centerX, baseY, centerZ, this.scene, false); // 建立窄長的斜紋方塊。
        if (side === 0) stripe.position.set(centerX + offset, baseY, centerZ + size / 2 + 0.035); // 放置前側斜紋。
        if (side === 1) stripe.position.set(centerX + offset, baseY, centerZ - size / 2 - 0.035); // 放置後側斜紋。
        if (side === 2) stripe.position.set(centerX + size / 2 + 0.035, baseY, centerZ + offset); // 放置右側斜紋。
        if (side === 3) stripe.position.set(centerX - size / 2 - 0.035, baseY, centerZ + offset); // 放置左側斜紋。
        stripe.rotation.z = 0.48; // 將每條色帶傾斜成斜紋效果。
        if (side > 1) stripe.rotation.y = Math.PI / 2; // 將左右側色帶轉向平台側面。
      } // 結束單一側面色帶排列。
    } // 結束四側色帶排列。
  } // 結束平台警示斜紋建立程序。
  addTree(x, z, purple = false) { // 使用圓柱樹幹與三顆多面球冠組成低多邊形樹。
    const groundY = 0.79; // 設定樹木所在平台的地面高度。
    this.cylinder(0.17, 0.23, 1.45, 0x84583c, x, groundY + 0.72, z, 7); // 建立略微收尖的棕色樹幹。
    this.obstacles.push({ x, z, radius: 0.48 }); // 將樹幹與樹冠範圍加入玩家碰撞清單。
    const colors = purple ? [0x9c6eb0, 0xb47bc4, 0x855b9e] : [0x3f9861, 0x57ad70, 0x347e58]; // 選擇綠色或紫色樹冠配色。
    this.sphere(0.88, colors[0], x, groundY + 1.92, z, this.scene, 1); // 建立樹冠底部的大型多面球。
    this.sphere(0.7, colors[1], x - 0.12, groundY + 2.58, z + 0.02, this.scene, 1); // 建立樹冠中層的中型多面球。
    this.sphere(0.52, colors[2], x + 0.1, groundY + 3.1, z - 0.04, this.scene, 1); // 建立樹冠頂端的小型多面球。
  } // 結束低多邊形樹木建立程序。
  addBench(x, z, facing = 1) { // 以木條座椅與方柱支架拼成長椅。
    const wood = 0xb77945; // 設定長椅木材顏色。
    const darkWood = 0x71513a; // 設定長椅支架顏色。
    const group = new THREE.Group(); // 建立長椅的物件群組。
    group.position.set(x, 0.79, z); // 設定長椅所在位置。
    group.rotation.y = facing === 1 ? 0 : Math.PI; // 讓長椅朝向步道內側。
    this.box(1.48, 0.13, 0.48, wood, 0, 0.52, 0, group); // 建立長椅座面。
    this.box(1.48, 0.13, 0.12, wood, 0, 1.02, 0.18, group); // 建立長椅靠背上木條。
    this.box(1.48, 0.13, 0.12, wood, 0, 0.82, 0.18, group); // 建立長椅靠背下木條。
    for (const legX of [-0.56, 0.56]) { // 在座椅左右兩側建立金屬支腳。
      this.box(0.12, 0.58, 0.12, darkWood, legX, 0.25, -0.12, group); // 建立座面下方支腳。
      this.box(0.12, 0.92, 0.12, darkWood, legX, 0.59, 0.17, group); // 建立靠背支撐柱。
    } // 結束長椅支腳建立程序。
    this.scene.add(group); // 將完整長椅加入場景。
    this.obstacles.push({ x, z, radius: 0.72 }); // 將長椅周圍加入玩家碰撞範圍。
  } // 結束長椅建立程序。
  addLamp(x, z) { // 以圓柱燈桿、方形燈罩與暖色燈泡組成路燈。
    const group = new THREE.Group(); // 建立路燈物件群組。
    group.position.set(x, 0.79, z); // 設定路燈所在位置。
    this.cylinder(0.09, 0.13, 2.35, 0x405e60, 0, 1.17, 0, 8, group); // 建立深綠色圓柱燈桿。
    this.box(0.72, 0.1, 0.12, 0x405e60, 0.3, 2.29, 0, group); // 建立燈罩支臂。
    this.box(0.48, 0.36, 0.42, 0xe7bd55, 0.56, 2.08, 0, group); // 建立暖黃色方形燈罩。
    this.sphere(0.17, 0xfff0a3, 0.56, 1.88, 0, group, 1); // 加入多面球狀燈泡。
    this.scene.add(group); // 將路燈群組加入場景。
    this.obstacles.push({ x, z, radius: 0.32 }); // 將路燈底座加入玩家碰撞範圍。
  } // 結束路燈建立程序。
  addPlatform(centerX, index) { // 建立浮島基座、斜紋、步道與島上設施。
    const size = 5.8; // 設定方形平台寬度與深度。
    const baseY = 0.18; // 設定厚實的漂浮基座中心高度。
    this.box(size, 0.9, size, 0x35434a, centerX, baseY, 0); // 建立深色方形漂浮基座。
    this.addStripedSides(centerX, 0, size, baseY, 0.9); // 在基座四側加上黃黑警示斜紋。
    const deck = this.box(size, 0.16, size, 0xcce8d7, centerX, 0.7, 0); // 建立淺綠色平台步道表面。
    this.walkableSurfaces.push(deck); // 登記平台表面供滑鼠射線選取。
    this.box(size + 0.1, 0.1, size + 0.1, 0xf3e7c7, centerX, 0.59, 0); // 加入步道外緣的淺色鑲邊。
    const treePositions = [[centerX - 1.9, -1.65], [centerX + 1.9, 1.55]]; // 設定每座平台的兩棵樹木位置。
    treePositions.forEach((position, treeIndex) => this.addTree(position[0], position[1], index === 1 && treeIndex === 1)); // 為中央平台其中一棵樹選用紫色樹冠。
    this.addBench(centerX, 2.05, 1); // 在平台一側設置面向步道的長椅。
    this.addLamp(centerX + 2.15, -1.85); // 在平台另一側設置低多邊形路燈。
  } // 結束平台建立程序。
  addBridge(centerX) { // 在相鄰浮島之間架設鋪板橋與黃色欄杆。
    const gapCenter = centerX + 3.5; // 計算相鄰平台之間的橋梁中心。
    const bridgeLength = 1.65; // 設定橋梁沿 x 軸的長度。
    const bridgeWidth = 1.55; // 設定橋面寬度。
    const bridgeDeck = this.box(bridgeLength, 0.18, bridgeWidth, 0xb98852, gapCenter, 0.73, 0); // 建立棕色木板橋面。
    this.walkableSurfaces.push(bridgeDeck); // 登記橋面供滑鼠射線選取。
    this.box(bridgeLength, 0.08, bridgeWidth + 0.12, 0xe8d3ad, gapCenter, 0.62, 0); // 建立橋面淺色外框。
    for (const side of [-1, 1]) { // 在橋面的兩側各自建立黃色安全欄杆。
      const railZ = side * (bridgeWidth / 2 - 0.08); // 計算橋邊欄杆的 z 軸位置。
      for (let postIndex = 0; postIndex < 4; postIndex += 1) { // 沿橋梁均勻排列欄杆立柱。
        const postX = gapCenter - bridgeLength / 2 + 0.08 + postIndex * (bridgeLength - 0.16) / 3; // 計算立柱的 x 軸位置。
        this.box(0.09, 0.82, 0.09, 0xf1c343, postX, 1.16, railZ); // 建立鮮黃色方形立柱。
      } // 結束單側欄杆立柱排列。
      this.box(bridgeLength, 0.09, 0.1, 0xf1c343, gapCenter, 1.53, railZ); // 建立欄杆上方扶手。
      this.box(bridgeLength, 0.07, 0.08, 0xf1c343, gapCenter, 1.14, railZ); // 建立欄杆中段橫桿。
    } // 結束橋梁兩側欄杆建立程序。
  } // 結束橋梁建立程序。
  addPlatforms() { // 將三座平台與兩座橋梁組合成完整島嶼公園。
    const platformCenters = [-7, 0, 7]; // 設定三座方形平台沿水平方向的中心位置。
    platformCenters.forEach((centerX, index) => this.addPlatform(centerX, index)); // 建立三座有獨立配置的公園平台。
    this.addBridge(-7); // 連接左側與中央平台。
    this.addBridge(0); // 連接中央與右側平台。
  } // 結束平台與橋梁配置程序。
  addWaypoints() { // 在三座平台安排五個有名稱與介紹的集章地點。
    const locations = [ // 定義集章點座標、編號、名稱與地點說明。
      { number: '01', name: '潮汐花園', description: '沿著水岸種滿耐風的花草，是島上最安靜的休憩角落。', x: -8.65, z: 1.8 }, // 設定左側平台的花園集章點。
      { number: '02', name: '木棧觀景台', description: '站在棧台邊可以眺望三座漂浮平台與相連的橋梁。', x: -5.35, z: -1.7 }, // 設定左側平台的觀景集章點。
      { number: '03', name: '中央樹蔭', description: '紫色樹冠下有一張長椅，適合稍作停留。', x: -1.7, z: 1.75 }, // 設定中央平台的樹蔭集章點。
      { number: '04', name: '微光路燈', description: '傍晚時分，暖黃色的燈光會照亮通往橋面的步道。', x: 1.75, z: -1.7 }, // 設定中央平台的路燈集章點。
      { number: '05', name: '東側碼頭', description: '從東側碼頭回望，能看見公園與水面交會的景色。', x: 7.1, z: 1.75 } // 設定右側平台的碼頭集章點。
    ]; // 結束集章地點資料。
    locations.forEach((location) => { // 依地點資料建立地面圓圈與記錄資料。
      const diskMaterial = new THREE.MeshBasicMaterial({ color: 0xf28a3c, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide }); // 建立半透明橘色地面圓盤材質。
      const disk = new THREE.Mesh(new THREE.CircleGeometry(0.52, 28), diskMaterial); // 建立橘色集章圓盤。
      disk.rotation.x = -Math.PI / 2; // 將圓盤平放於平台表面。
      disk.position.set(location.x, 0.789, location.z); // 將圓盤放在步道上方避免閃爍。
      const ringMaterial = new THREE.MeshBasicMaterial({ color: 0xf28a3c }); // 建立明亮的圓圈外框材質。
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.045, 8, 28), ringMaterial); // 建立橘色圓環。
      ring.rotation.x = -Math.PI / 2; // 將圓環平放於地面。
      ring.position.set(location.x, 0.805, location.z); // 將圓環稍微抬高以清楚顯示。
      this.scene.add(disk, ring); // 將地面圓盤與外框加入場景。
      this.waypoints.push({ ...location, position: new THREE.Vector3(location.x, 0.79, location.z), disk, ring, stamped: false }); // 儲存點位、說明與集章狀態。
    }); // 結束集章點建立程序。
  } // 結束集章地點建立程序。
  addSegment(parent, start, end, radius, color) { // 在兩個座標之間建立可對準方向的圓柱桿件。
    const startPoint = new THREE.Vector3(start[0], start[1], start[2]); // 將起點座標轉成向量。
    const endPoint = new THREE.Vector3(end[0], end[1], end[2]); // 將終點座標轉成向量。
    const direction = new THREE.Vector3().subVectors(endPoint, startPoint); // 計算桿件方向與長度。
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 6), this.material(color)); // 建立圓柱桿件網格。
    mesh.position.copy(startPoint).add(endPoint).multiplyScalar(0.5); // 將桿件移至起點與終點的中點。
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()); // 將圓柱 y 軸旋轉對準桿件方向。
    mesh.castShadow = true; // 讓桿件投射陰影。
    parent.add(mesh); // 將桿件加入人物或腳踏車群組。
    return mesh; // 回傳桿件網格。
  } // 結束桿件建立程序。
  capsule(parent, radius, height, color, x = 0, y = 0, z = 0) { // 建立指定總高度的膠囊造型身體部件。
    const cylinderLength = Math.max(height - radius * 2, 0.01); // 依指定高度計算膠囊中段圓柱長度。
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, cylinderLength, 4, 8), this.material(color)); // 建立低多邊形膠囊網格。
    mesh.position.set(x, y, z); // 設定膠囊部件在父群組中的位置。
    mesh.castShadow = true; // 讓膠囊部件投射柔和陰影。
    mesh.receiveShadow = true; // 讓膠囊部件接收陰影。
    parent.add(mesh); // 將膠囊部件加入指定群組。
    return mesh; // 回傳膠囊網格供後續調整。
  } // 結束膠囊部件建立程序。
  createJointedLimb(parent, radius, upperHeight, lowerHeight, color, origin, isLeg = false, shoeColor = 0x384653) { // 建立含上下肢與兩端關節的可動四肢。
    const upperJoint = new THREE.Group(); // 建立肩膀或髖部的旋轉群組。
    upperJoint.position.set(origin[0], origin[1], origin[2]); // 設定上肢根關節位置。
    parent.add(upperJoint); // 將上肢根關節掛入角色骨架。
    this.capsule(upperJoint, radius, upperHeight, color, 0, -upperHeight / 2, 0); // 建立肩膀至手肘或髖部至膝蓋的膠囊肢體。
    const rootBall = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.2, 8, 6), this.material(color)); // 建立肩膀或髖部球形關節。
    upperJoint.add(rootBall); // 將根關節球加入上肢群組。
    const lowerJoint = new THREE.Group(); // 建立手肘或膝蓋旋轉群組。
    lowerJoint.position.y = -upperHeight; // 將下肢關節放在上肢末端。
    upperJoint.add(lowerJoint); // 將手肘或膝蓋掛到上肢之下。
    this.capsule(lowerJoint, radius * 0.9, lowerHeight, color, 0, -lowerHeight / 2, 0); // 建立手肘至手腕或膝蓋至腳踝的膠囊肢體。
    const endBall = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), this.material(color)); // 建立手腕或腳踝球形關節。
    endBall.position.y = -lowerHeight; // 將末端關節球放在下肢末端。
    lowerJoint.add(endBall); // 將末端關節球加入下肢群組。
    if (isLeg) { // 只為腿部加上可隨腳踝移動的膠囊鞋子。
      const foot = this.capsule(lowerJoint, radius * 0.78, 0.2, shoeColor, 0, -lowerHeight, radius * 0.6); // 建立膠囊造型鞋子。
      foot.rotation.x = Math.PI / 2; // 將鞋子轉成朝角色前方的姿勢。
    } // 結束腿部鞋子建立判斷。
    return { upper: upperJoint, lower: lowerJoint }; // 回傳上下關節群組供動畫控制。
  } // 結束關節四肢建立程序。
  createCharacter(options = {}, cycling = false) { // 依外觀選項建立球形頭與膠囊軀幹及四肢。
    const group = new THREE.Group(); // 建立角色根群組。
    const shirtColor = options.shirtColor ?? 0xe67855; // 讀取上衣顏色或使用預設暖色。
    const hairColor = options.hairColor ?? 0x493729; // 讀取頭髮顏色或使用預設深棕色。
    const skinColor = options.skinColor ?? 0xf0c39a; // 讀取膚色或使用預設膚色。
    const shoeColor = options.shoeColor ?? 0x384653; // 讀取鞋子顏色或使用預設深色。
    this.capsule(group, 0.13, 0.54, shirtColor, 0, 1, 0); // 建立高 0.54 的膠囊上身，與直徑 0.36 的頭部形成 1 比 1.5 比例。
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), this.material(skinColor)); // 建立圓球造型頭部。
    head.position.set(0, 1.47, 0); // 將頭部放在軀幹上方。
    head.castShadow = true; // 讓頭部投射柔和陰影。
    group.add(head); // 將頭部加入角色群組。
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.187, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58), this.material(hairColor)); // 建立依選項設定顏色的低多邊形髮頂。
    hair.position.set(0, 1.49, 0); // 將髮頂覆蓋於球形頭部上半部。
    hair.castShadow = true; // 讓髮頂投射柔和陰影。
    group.add(hair); // 將髮頂加入角色群組。
    if (options.hasHat) { // 依角色選項決定是否加上帽子。
      const hatColor = options.hatColor ?? 0xe5a34f; // 讀取帽子顏色或採用橘黃色。
      this.cylinder(0.16, 0.21, 0.08, hatColor, 0, 1.64, 0, 8, group); // 建立帽沿。
      this.cylinder(0.12, 0.17, 0.15, hatColor, 0, 1.74, 0, 8, group); // 建立帽冠。
    } // 結束帽子建立判斷。
    if (options.hasBackpack) { // 依角色選項決定是否背著背包。
      const backpackColor = options.backpackColor ?? 0x687d53; // 讀取背包顏色或採用橄欖綠。
      this.box(0.3, 0.38, 0.17, backpackColor, 0, 1.01, -0.2, group); // 建立角色背後的方形背包。
      this.box(0.07, 0.35, 0.06, 0x394b3e, -0.12, 1.03, -0.1, group); // 建立背包左側肩帶。
      this.box(0.07, 0.35, 0.06, 0x394b3e, 0.12, 1.03, -0.1, group); // 建立背包右側肩帶。
    } // 結束背包建立判斷。
    const arms = [ // 建立左右手臂的肩膀與手肘關節群組。
      this.createJointedLimb(group, 0.055, 0.32, 0.29, shirtColor, [-0.2, 1.21, 0]), // 建立角色左臂及肩肘關節。
      this.createJointedLimb(group, 0.055, 0.32, 0.29, shirtColor, [0.2, 1.21, 0]) // 建立角色右臂及肩肘關節。
    ]; // 結束手臂關節清單。
    const legs = [ // 建立左右腿部的髖部與膝蓋關節群組。
      this.createJointedLimb(group, 0.07, 0.31, 0.31, 0x405782, [-0.1, 0.76, 0], true, shoeColor), // 建立角色左腿、膠囊鞋與髖膝關節。
      this.createJointedLimb(group, 0.07, 0.31, 0.31, 0x405782, [0.1, 0.76, 0], true, shoeColor) // 建立角色右腿、膠囊鞋與髖膝關節。
    ]; // 結束腿部關節清單。
    if (cycling) arms.forEach((arm, index) => { // 騎士手臂向前伸展以握住車把。
      arm.upper.rotation.x = -Math.PI / 2; // 將上臂旋轉到車把方向。
      arm.upper.rotation.z = index === 0 ? -0.12 : 0.12; // 將左右手臂分開對準車把兩側。
      arm.lower.rotation.x = 0.12; // 微彎手肘以呈現握把姿勢。
    }); // 結束騎士手臂姿勢設定。
    if (options.hasPet) { // 依角色選項決定是否帶著寵物散步。
      const pet = new THREE.Group(); // 建立會跟隨角色移動的寵物群組。
      pet.position.set(-0.53, 0, 0.03); // 將寵物安排在角色身側。
      const petColor = options.petColor ?? 0xc98d55; // 讀取寵物毛色或使用暖棕色。
      this.capsule(pet, 0.11, 0.34, petColor, 0, 0.29, 0); // 建立膠囊形寵物身體。
      const petHead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), this.material(petColor)); // 建立寵物圓球頭部。
      petHead.position.set(0, 0.43, 0.19); // 將寵物頭部朝向角色前方。
      pet.add(petHead); // 將寵物頭部加入寵物群組。
      for (const legX of [-0.07, 0.07]) { // 在寵物身體兩側各建立前後腿。
        for (const legZ of [-0.1, 0.1]) this.capsule(pet, 0.035, 0.18, petColor, legX, 0.1, legZ); // 建立寵物的四條短膠囊腿。
      } // 結束寵物腿部建立程序。
      group.add(pet); // 將寵物加入角色群組以便隨路線移動。
      this.addSegment(group, [-0.2, 0.9, 0], [-0.5, 0.52, 0.08], 0.012, 0x6a6253); // 加上連接人物與寵物的細牽繩。
    } // 結束寵物建立判斷。
    return { object: group, joints: { arms, legs, head } }; // 回傳角色物件與所有可動畫關節。
  } // 結束角色外觀與骨架建立程序。
  createBicyclePerson(options = {}) { // 建立含關節化膠囊騎士與腳踏車的角色群組。
    const group = new THREE.Group(); // 建立騎士與腳踏車的根群組。
    const dark = 0x34494b; // 設定腳踏車車架與輪胎的深色。
    const wheelMaterial = this.material(dark); // 建立車輪共用材質。
    for (const wheelX of [-0.48, 0.48]) { // 在車架前後兩端各自建立車輪。
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.11, 12), wheelMaterial); // 建立低多邊形圓柱車輪。
      wheel.rotation.x = Math.PI / 2; // 將圓柱軸轉向人物左右方向。
      wheel.position.set(wheelX, 0.36, 0); // 設定車輪中心位置。
      wheel.castShadow = true; // 讓車輪投射陰影。
      group.add(wheel); // 將車輪加入腳踏車群組。
    } // 結束車輪建立程序。
    this.addSegment(group, [-0.48, 0.36, 0], [-0.05, 0.38, 0], 0.035, 0x3d7980); // 建立腳踏車下方車架。
    this.addSegment(group, [-0.05, 0.38, 0], [0.18, 0.76, 0], 0.035, 0x3d7980); // 建立腳踏車上方車架。
    this.addSegment(group, [0.18, 0.76, 0], [-0.05, 0.38, 0], 0.035, 0x3d7980); // 建立腳踏車中央斜向車架。
    this.addSegment(group, [0.18, 0.76, 0], [0.48, 0.36, 0], 0.035, 0x3d7980); // 建立通往前輪的車架。
    this.addSegment(group, [0.1, 0.77, 0], [0.36, 0.77, 0], 0.035, dark); // 建立腳踏車把手。
    this.box(0.22, 0.07, 0.19, dark, -0.03, 0.78, 0, group); // 建立騎士座墊。
    const rider = this.createCharacter(options, true); // 使用共用角色骨架建立有帽子與可設定外觀的騎士。
    rider.object.rotation.y = Math.PI / 2; // 將騎士轉向腳踏車前進方向。
    group.add(rider.object); // 將騎士角色掛入腳踏車群組。
    return { object: group, joints: rider.joints }; // 回傳腳踏車群組與騎士的可動關節。
  } // 結束腳踏車騎士建立程序。
  createWalker(options = {}) { // 使用共用關節骨架建立步行角色。
    return this.createCharacter(options, false); // 回傳含可擺動四肢的步行角色。
  } // 結束路人建立程序。
  addPeople() { // 在平台步道上加入步行路人與來回騎乘的腳踏車騎士。
    const walkers = [ // 定義步行路人的起點、終點、速度與起始時間差。
      { start: [-8.9, 0.69, 0.45], end: [-5.1, 0.69, 0.45], speed: 0.17, offset: 0, options: { shirtColor: 0xe67855, hairColor: 0x493729, hasHat: false, hasBackpack: true, hasPet: true, petColor: 0xc98d55 } }, // 設定左側平台路人、背包、寵物與外觀。
      { start: [-1.6, 0.69, -0.45], end: [1.65, 0.69, -0.45], speed: 0.14, offset: 0.55, options: { shirtColor: 0x4c879a, hairColor: 0x262b35, hasHat: true, hatColor: 0xe5a34f, hasBackpack: false, hasPet: false } }, // 設定中央平台戴帽路人的外觀。
      { start: [5.2, 0.69, 0.45], end: [8.8, 0.69, 0.45], speed: 0.16, offset: 0.9, options: { shirtColor: 0xd66882, hairColor: 0x76513b, hasHat: false, hasBackpack: false, hasPet: false } }, // 設定右側平台路人的外觀。
    ]; // 結束步行路線清單。
    walkers.forEach((route) => { // 依路線建立並登記每一位步行路人。
      const person = this.createWalker(route.options); // 依路線選項建立不同服裝、髮色與裝備的路人。
      this.scene.add(person.object); // 將路人加入場景。
      this.people.push({ ...person, ...route, cycling: false }); // 登記路線、角色關節與步行動畫狀態。
    }); // 結束步行路人建立程序。
    const cyclists = [ // 定義腳踏車騎士的起點、終點與移動速度。
      { start: [-3.85, 0.78, -0.35], end: [-3.05, 0.78, -0.35], speed: 0.12, offset: 0.2, options: { shirtColor: 0x54a477, hairColor: 0x34251f, hasHat: true, hatColor: 0xe5a34f, hasBackpack: false, hasPet: false } }, // 設定左側橋面騎士的服裝與安全帽。
      { start: [3.05, 0.78, 0.35], end: [3.85, 0.78, 0.35], speed: 0.13, offset: 0.7, options: { shirtColor: 0xe48b47, hairColor: 0x5b3829, hasHat: true, hatColor: 0xd84b42, hasBackpack: true, backpackColor: 0x3c7080, hasPet: false } }, // 設定右側橋面騎士的服裝、安全帽與背包。
    ]; // 結束腳踏車路線清單。
    cyclists.forEach((route) => { // 依路線建立並登記腳踏車騎士。
      const person = this.createBicyclePerson(route.options); // 依騎士選項建立關節化人物與腳踏車。
      this.scene.add(person.object); // 將騎士與腳踏車加入場景。
      this.people.push({ ...person, ...route, cycling: true }); // 登記腳踏車路線與踩踏動畫狀態。
    }); // 結束腳踏車騎士建立程序。
  } // 結束人物與路線建立程序。
  setPlayerProfile(options) { // 依表單選項更新玩家角色外觀並保留目前位置。
    const position = this.player ? this.player.object.position.clone() : new THREE.Vector3(-7, 0.69, 0); // 記錄更新前的玩家所在位置。
    this.playerSettings = { ...this.playerSettings, ...options }; // 合併新的服裝、髮色與裝備設定。
    if (this.player) this.scene.remove(this.player.object); // 移除舊角色模型。
    this.player = this.createCharacter(this.playerSettings, false); // 依最新設定重建球頭膠囊玩家角色。
    this.player.object.position.copy(position); // 將新角色放回原本所在位置。
    this.scene.add(this.player.object); // 將更新後的玩家角色加入場景。
  } // 結束玩家外觀更新程序。
  setPlayerName(name) { // 更新玩家在畫面標籤顯示的暱稱。
    this.playerName = name.trim().slice(0, 16) || '小島旅人'; // 限制暱稱長度並提供空白時的預設名稱。
  } // 結束玩家暱稱更新程序。
  setPlayerDestination(point, waypoint = null) { // 指派玩家沿平台與橋面前往指定位置。
    const destination = this.findNearestWalkable(point.x, point.z); // 將目標限制在最近的可行走且無障礙位置。
    if (!destination) return; // 找不到安全落點時保留目前目的地。
    const islandCenters = [-7, 0, 7]; // 設定三座平台的水平中心供跨島路徑規劃使用。
    const startIsland = this.getIslandIndex(this.player.object.position.x); // 判斷玩家目前最接近的平台。
    const endIsland = this.getIslandIndex(destination.x); // 判斷目的地最接近的平台。
    const path = []; // 建立跨平台時依序通過的橋面節點。
    const direction = Math.sign(endIsland - startIsland); // 計算跨島路徑的移動方向。
    for (let island = startIsland; island !== endIsland; island += direction) { // 依序規劃每一座相鄰平台之間的橋梁。
      const bridgeX = (islandCenters[island] + islandCenters[island + direction]) / 2; // 計算相鄰平台間橋梁的中心位置。
      path.push(new THREE.Vector3(bridgeX, 0.73, 0)); // 將橋梁中心加入安全路徑節點。
    } // 結束跨平台橋面路徑規劃。
    path.push(new THREE.Vector3(destination.x, this.getPlayerGroundHeight(destination.x, destination.z), destination.z)); // 將使用者選取的安全落點加入路徑末端。
    this.playerPath = path; // 儲存玩家接下來要逐一通過的移動節點。
    this.playerTarget = this.playerPath.shift() || null; // 開始前往第一個路徑節點。
    this.selectedWaypoint = waypoint; // 設定下方介紹區目前顯示的地點。
  } // 結束玩家目的地設定程序。
  getIslandIndex(x) { // 依玩家水平座標回傳最近的平台索引。
    return THREE.MathUtils.clamp(Math.round((x + 7) / 7), 0, 2); // 將 x 軸位置換算成左、中、右平台索引。
  } // 結束平台索引判斷程序。
  isWalkableAt(x, z) { // 判斷玩家中心是否仍位於平台或橋面的安全區域。
    const platformMargin = 0.18; // 預留角色半徑以避免腳底跨出平台邊緣。
    const onPlatform = [-7, 0, 7].some((centerX) => Math.abs(x - centerX) <= 2.9 - platformMargin && Math.abs(z) <= 2.9 - platformMargin); // 檢查三座平台的安全內縮範圍。
    const onBridge = [-3.5, 3.5].some((centerX) => Math.abs(x - centerX) <= 0.825 + platformMargin && Math.abs(z) <= 0.775 - platformMargin); // 檢查兩座橋面並保留橋欄內側通道。
    return onPlatform || onBridge; // 只允許玩家留在平台或橋面上。
  } // 結束可行走區域判斷。
  isBlockedAt(x, z) { // 檢查位置是否在可行走表面以外或碰到障礙物。
    if (!this.isWalkableAt(x, z)) return true; // 將水面與平台外側視為不可通行。
    return this.obstacles.some((obstacle) => Math.hypot(x - obstacle.x, z - obstacle.z) < obstacle.radius + 0.2); // 以圓形碰撞範圍檢查樹木、長椅及路燈。
  } // 結束玩家位置碰撞判斷。
  findNearestWalkable(x, z) { // 將點擊位置修正為附近安全可行走的座標。
    if (!this.isBlockedAt(x, z)) return new THREE.Vector3(x, 0, z); // 目標安全時直接回傳原座標。
    for (let radius = 0.2; radius <= 1.6; radius += 0.2) { // 由近至遠搜尋周圍可行走位置。
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) { // 以十六個方向檢查每一圈的候選位置。
        const candidateX = x + Math.cos(angle) * radius; // 計算候選位置的 x 軸座標。
        const candidateZ = z + Math.sin(angle) * radius; // 計算候選位置的 z 軸座標。
        if (!this.isBlockedAt(candidateX, candidateZ)) return new THREE.Vector3(candidateX, 0, candidateZ); // 回傳第一個安全候選位置。
      } // 結束目前半徑的方向搜尋。
    } // 結束鄰近安全位置搜尋。
    return null; // 周圍沒有安全位置時回傳空值。
  } // 結束安全目的地搜尋程序。
  getPlayerGroundHeight(x, z) { // 取得玩家目前平台或橋面的根節點高度。
    const onBridge = [-3.5, 3.5].some((centerX) => Math.abs(x - centerX) <= 0.825 && Math.abs(z) <= 0.7); // 檢查玩家是否站在橋面上。
    return onBridge ? 0.73 : 0.69; // 依橋面或平台高度回傳角色腳底基準。
  } // 結束玩家地面高度判斷程序。
  getWaypointScreenPositions() { // 將集章點與標籤錨點投影到 p5.js 畫布座標。
    this.camera.updateMatrixWorld(); // 確保投影使用最新的相機方向與位置。
    return this.waypoints.map((waypoint) => { // 逐一計算每個集章點的螢幕座標。
      const labelPoint = waypoint.position.clone().add(new THREE.Vector3(0, 1.55, 0)).project(this.camera); // 將標籤錨點轉換為透視投影座標。
      const markerPoint = waypoint.position.clone().project(this.camera); // 將地面圓圈位置轉換為透視投影座標。
      return { waypoint, x: (labelPoint.x + 1) * window.innerWidth / 2, y: (1 - labelPoint.y) * window.innerHeight / 2, markerX: (markerPoint.x + 1) * window.innerWidth / 2, markerY: (1 - markerPoint.y) * window.innerHeight / 2, visible: labelPoint.z > -1 && labelPoint.z < 1 }; // 回傳 p5.js 標籤與地面圓圈座標。
    }); // 結束集章點座標投影。
  } // 結束集章點投影程序。
  getPlayerScreenPosition() { // 將玩家頭頂位置投影到 p5.js 畫布座標。
    if (!this.player) return null; // 玩家尚未建立時不回傳畫面座標。
    this.camera.updateMatrixWorld(); // 確保使用最新相機矩陣計算玩家投影。
    const point = this.player.object.position.clone().add(new THREE.Vector3(0, 1.95, 0)).project(this.camera); // 將玩家頭頂座標轉換成透視投影位置。
    return { x: (point.x + 1) * window.innerWidth / 2, y: (1 - point.y) * window.innerHeight / 2, visible: point.z > -1 && point.z < 1 }; // 回傳玩家暱稱標籤座標。
  } // 結束玩家位置投影程序。
  handleMapClick(clientX, clientY) { // 將標籤點擊或平台點擊轉為玩家目的地。
    const clickedLabel = this.getWaypointScreenPositions().find((item) => item.visible && Math.abs(clientX - item.x) < 82 && Math.abs(clientY - item.y) < 22); // 判斷點擊是否落在集章標籤上。
    if (clickedLabel) { // 點選標籤時直接前往對應集章點。
      this.setPlayerDestination(clickedLabel.waypoint.position, clickedLabel.waypoint); // 將玩家目的地設為標籤對應地點。
      return; // 避免再執行一般地圖射線選取。
    } // 結束集章標籤點擊判斷。
    const pointer = new THREE.Vector2(clientX / window.innerWidth * 2 - 1, -(clientY / window.innerHeight) * 2 + 1); // 將滑鼠位置轉換成 Three.js 正規化座標。
    this.raycaster.setFromCamera(pointer, this.camera); // 從透視攝影機向地圖發射射線。
    const intersections = this.raycaster.intersectObjects(this.walkableSurfaces, false); // 只檢查平台與橋面等可行走表面。
    if (!intersections.length) return; // 點擊水面或場景外時不移動玩家。
    const hit = intersections[0].point; // 取得滑鼠所點到的最近平台位置。
    const nearbyWaypoint = this.waypoints.find((waypoint) => Math.hypot(hit.x - waypoint.position.x, hit.z - waypoint.position.z) < 0.62); // 判斷點擊位置是否落在集章圈附近。
    this.setPlayerDestination(hit, nearbyWaypoint || null); // 讓角色前往點擊位置並更新地點介紹。
  } // 結束地圖點擊處理程序。
  stampNearbyWaypoints() { // 玩家走進橘色圓圈時完成集章並更新顏色。
    this.waypoints.forEach((waypoint) => { // 檢查玩家與每個尚未完成的集章圈距離。
      if (waypoint.stamped || Math.hypot(this.player.object.position.x - waypoint.position.x, this.player.object.position.z - waypoint.position.z) > 0.58) return; // 略過已完成或距離過遠的地點。
      waypoint.stamped = true; // 標記目前地點已完成集章。
      waypoint.disk.material.color.set(0x43a874); // 將地面圓盤改為綠色。
      waypoint.ring.material.color.set(0x27865c); // 將圓圈外框改為深綠色。
      this.stampedCount += 1; // 更新已完成的集章數量。
      this.selectedWaypoint = waypoint; // 顯示剛完成地點的介紹。
      if (this.stampedCount === this.waypoints.length) this.isComplete = true; // 五個地點全部完成時顯示完成狀態。
    }); // 結束集章距離檢查。
  } // 結束集章狀態更新程序。
  updatePlayer(deltaSeconds) { // 讓玩家朝目的地移動並驅動其關節步行動畫。
    if (!this.player) return; // 玩家尚未建立時不執行移動更新。
    let moving = false; // 記錄玩家本影格是否正在移動。
    if (this.playerTarget) { // 有有效目的地時逐步移動玩家。
      const direction = new THREE.Vector3(this.playerTarget.x - this.player.object.position.x, 0, this.playerTarget.z - this.player.object.position.z); // 計算玩家到目的地的水平方向。
      const distance = direction.length(); // 計算與目的地的水平距離。
      if (distance > 0.06) { // 尚未抵達時依速度前進。
        direction.normalize(); // 將移動方向轉成單位向量。
        const step = Math.min(distance, 2.15 * deltaSeconds); // 限制每個影格的最大移動距離。
        this.player.object.position.x += direction.x * step; // 更新玩家的 x 軸位置。
        this.player.object.position.z += direction.z * step; // 更新玩家的 z 軸位置。
        this.player.object.rotation.y = Math.atan2(direction.x, direction.z); // 讓玩家面向前進方向。
        moving = true; // 標記玩家正在步行。
      } else { // 抵達目的地時清除目標。
        this.player.object.position.x = this.playerTarget.x; // 將玩家精確放到目的地 x 座標。
        this.player.object.position.z = this.playerTarget.z; // 將玩家精確放到目的地 z 座標。
        this.playerTarget = null; // 清除已抵達的目的地。
      } // 結束目的地距離判斷。
    } // 結束玩家移動判斷。
    this.stampNearbyWaypoints(); // 每個影格檢查玩家是否走入集章圓圈。
    if (moving) this.playerGait += deltaSeconds * 11; // 只在移動時推進步行動畫相位。
    const swing = moving ? Math.sin(this.playerGait) * 0.42 : 0; // 計算玩家手腳擺動角度。
    this.player.joints.legs[0].upper.rotation.z = swing; // 擺動玩家左腿髖關節。
    this.player.joints.legs[1].upper.rotation.z = -swing; // 反向擺動玩家右腿髖關節。
    this.player.joints.legs[0].lower.rotation.z = moving ? Math.max(0, Math.sin(this.playerGait)) * 0.3 : 0; // 依步伐彎曲玩家左膝。
    this.player.joints.legs[1].lower.rotation.z = moving ? Math.max(0, Math.sin(this.playerGait + Math.PI)) * 0.3 : 0; // 依步伐彎曲玩家右膝。
    this.player.joints.arms[0].upper.rotation.z = -swing * 0.7; // 配合步伐反向擺動玩家左臂。
    this.player.joints.arms[1].upper.rotation.z = swing * 0.7; // 配合步伐反向擺動玩家右臂。
    this.player.joints.arms[0].lower.rotation.z = moving ? 0.12 : 0; // 讓玩家左手肘自然彎曲。
    this.player.joints.arms[1].lower.rotation.z = moving ? 0.12 : 0; // 讓玩家右手肘自然彎曲。
    this.player.object.position.y = (this.playerTarget ? this.playerTarget.y : this.player.object.position.y) + (moving ? Math.abs(Math.sin(this.playerGait)) * 0.018 : 0); // 讓玩家隨步伐輕微起伏並維持地面高度。
  } // 結束玩家移動與步行動畫。
  bindCameraControls() { // 註冊游標控制俯視角與滑鼠拖曳旋轉功能。
    this.renderer.domElement.style.cursor = 'grab'; // 提示使用者可以按住滑鼠拖曳場景。
    window.addEventListener('pointerdown', (event) => { // 在場景畫布上偵測點擊或左鍵拖曳起點。
      if (event.button !== 0 || (event.target instanceof Element && event.target.closest('#profile-panel'))) return; // 忽略非左鍵與角色設定面板的操作。
      this.isDragging = true; // 設定相機進入拖曳旋轉狀態。
      this.dragStart = { x: event.clientX, y: event.clientY }; // 記錄點擊起點以區分移動與選點。
      this.lastPointerX = event.clientX; // 儲存拖曳起始的水平位置。
      this.renderer.domElement.style.cursor = 'grabbing'; // 顯示正在拖曳的游標樣式。
    }); // 結束滑鼠按鍵開始事件註冊。
    window.addEventListener('pointerup', (event) => { // 在視窗任意位置放開滑鼠時停止旋轉或處理地圖點擊。
      if (this.dragStart && Math.hypot(event.clientX - this.dragStart.x, event.clientY - this.dragStart.y) < 6 && !(event.target instanceof Element && event.target.closest('#profile-panel'))) this.handleMapClick(event.clientX, event.clientY); // 左鍵未拖曳時將點擊轉成玩家目的地。
      this.isDragging = false; // 清除相機拖曳旋轉狀態。
      this.dragStart = null; // 清除滑鼠按下位置。
      this.renderer.domElement.style.cursor = 'grab'; // 還原可拖曳的游標樣式。
    }); // 結束滑鼠放開事件註冊。
    window.addEventListener('pointermove', (event) => { // 隨游標移動更新相機角度。
      if (!this.isDragging && event.target instanceof Element && event.target.closest('#profile-panel')) return; // 游標在設定面板時不改變相機俯視角。
      const verticalRatio = THREE.MathUtils.clamp(event.clientY / window.innerHeight, 0, 1); // 將游標高度換算成零到一之間的比例。
      this.elevationDegrees = 50 - verticalRatio * 35; // 游標越靠上俯視角越大，範圍為 50 至 15 度。
      if (this.isDragging) { // 僅在按住左鍵時以水平移動旋轉相機。
        this.azimuth -= (event.clientX - this.lastPointerX) * 0.008; // 依水平拖曳距離更新環繞角度。
        this.lastPointerX = event.clientX; // 更新上一次滑鼠水平位置。
      } // 結束拖曳旋轉判斷。
      this.updateCameraPosition(); // 套用新的俯視角與環繞角度。
    }); // 結束游標移動事件註冊。
    window.addEventListener('blur', () => { // 切換視窗時避免相機停留在拖曳狀態。
      this.isDragging = false; // 取消相機拖曳旋轉狀態。
      this.renderer.domElement.style.cursor = 'grab'; // 還原可拖曳的游標樣式。
    }); // 結束視窗焦點事件註冊。
  } // 結束相機控制事件設定程序。
  setViewSize(value) { // 更新滾輪縮放值並保留目前俯視角與環繞角度。
    this.viewSize = THREE.MathUtils.clamp(value, 16, 43); // 限制相機距離，避免過近或過遠。
    this.updateCameraPosition(); // 依目前相機角度重新計算位置。
  } // 結束相機縮放程序。
  updateCameraPosition() { // 以球面座標計算俯視攝影機的位置與朝向。
    const target = new THREE.Vector3(0, 0.45, 0); // 設定相機環繞的島嶼中心點。
    const elevation = THREE.MathUtils.degToRad(this.elevationDegrees); // 將俯視角度轉為弧度。
    const horizontalDistance = Math.cos(elevation) * this.viewSize; // 計算相機與中心點的水平距離。
    this.camera.position.set( // 依環繞角與俯視角設定相機位置。
      target.x + Math.sin(this.azimuth) * horizontalDistance, // 計算相機的 x 軸座標。
      target.y + Math.sin(elevation) * this.viewSize, // 計算相機的 y 軸高度。
      target.z + Math.cos(this.azimuth) * horizontalDistance // 計算相機的 z 軸座標。
    ); // 結束相機位置設定。
    this.camera.lookAt(target); // 讓相機持續朝向島嶼中心。
  } // 結束相機縮放程序。
  update(deltaSeconds) { // 計算往返路線上的人物位置與面向。
    this.elapsed += Math.min(deltaSeconds, 0.05); // 累加經過時間並限制單影格時間差。
    this.people.forEach((person) => { // 逐一更新每位路人的路線進度。
      const phase = (this.elapsed * person.speed + person.offset) % 2; // 產生週期性的往返相位。
      const progress = phase < 1 ? phase : 2 - phase; // 將相位折返為零到一之間的進度。
      const direction = phase < 1 ? 1 : -1; // 判定目前行進方向以設定人物朝向。
      person.object.position.set( // 依路線插值設定人物世界座標。
        THREE.MathUtils.lerp(person.start[0], person.end[0], progress), // 計算目前 x 軸位置。
        THREE.MathUtils.lerp(person.start[1], person.end[1], progress), // 計算目前 y 軸平台高度。
        THREE.MathUtils.lerp(person.start[2], person.end[2], progress) // 計算目前 z 軸位置。
      ); // 結束人物位置設定。
      person.object.rotation.y = person.cycling ? (direction > 0 ? 0 : Math.PI) : (direction > 0 ? Math.PI / 2 : -Math.PI / 2); // 分別讓腳踏車與步行者朝向目前行進方向。
      const gait = this.elapsed * (person.cycling ? 10 : 8) + person.offset * Math.PI; // 依移動狀態計算四肢擺動相位。
      const stride = Math.sin(gait) * (person.cycling ? 0.42 : 0.5); // 計算步行或踩踏時的腿部往返角度。
      person.joints.legs[0].upper.rotation.z = stride; // 擺動左腿髖關節。
      person.joints.legs[1].upper.rotation.z = -stride; // 反向擺動右腿髖關節。
      person.joints.legs[0].lower.rotation.z = person.cycling ? 0.18 + Math.max(0, Math.sin(gait + 1)) * 0.48 : Math.max(0, Math.sin(gait)) * 0.32; // 彎曲左膝以表現踩踏或步行。
      person.joints.legs[1].lower.rotation.z = person.cycling ? 0.18 + Math.max(0, Math.sin(gait + Math.PI + 1)) * 0.48 : Math.max(0, Math.sin(gait + Math.PI)) * 0.32; // 彎曲右膝以表現踩踏或步行。
      if (person.cycling) { // 騎乘時讓手臂維持握把姿勢並持續踩踏。
        person.joints.arms[0].upper.rotation.x = -Math.PI / 2; // 左手持續伸向腳踏車把手。
        person.joints.arms[1].upper.rotation.x = -Math.PI / 2; // 右手持續伸向腳踏車把手。
        person.joints.arms[0].lower.rotation.x = 0.12; // 左手肘保持自然微彎。
        person.joints.arms[1].lower.rotation.x = 0.12; // 右手肘保持自然微彎。
      } else { // 步行時讓手臂與雙腿交錯前後擺動。
        person.joints.arms[0].upper.rotation.z = -stride * 0.72; // 反向擺動左肩手臂。
        person.joints.arms[1].upper.rotation.z = stride * 0.72; // 反向擺動右肩手臂。
        person.joints.arms[0].lower.rotation.z = Math.max(0, Math.sin(gait + 0.6)) * 0.2; // 隨步伐輕彎左手肘。
        person.joints.arms[1].lower.rotation.z = Math.max(0, Math.sin(gait + Math.PI + 0.6)) * 0.2; // 隨步伐輕彎右手肘。
      } // 結束步行與騎乘手臂動畫判斷。
      person.joints.head.rotation.z = Math.sin(gait * 0.5) * 0.025; // 讓頭部關節隨移動輕微晃動。
      if (!person.cycling) person.object.position.y += Math.abs(Math.sin(gait)) * 0.025; // 讓步行者隨步伐輕微上下起伏。
    }); // 結束本影格人物位置更新。
    this.updatePlayer(Math.min(deltaSeconds, 0.05)); // 更新玩家移動、關節擺動與集章狀態。
  } // 結束場景動畫更新程序。
  resize() { // 依視窗尺寸調整渲染解析度與攝影機比例。
    const width = Math.max(window.innerWidth, 1); // 確保畫布寬度至少為一像素。
    const height = Math.max(window.innerHeight, 1); // 確保畫布高度至少為一像素。
    this.camera.aspect = width / height; // 更新透視攝影機的畫面寬高比例。
    this.camera.updateProjectionMatrix(); // 套用新的攝影機投影矩陣。
    this.renderer.setSize(width, height); // 更新 Three.js 畫布尺寸。
  } // 結束視窗尺寸更新程序。
  render() { // 使用 Three.js 渲染器繪製目前場景。
    this.renderer.render(this.scene, this.camera); // 將場景與透視攝影機輸出至畫布。
  } // 結束場景繪製程序。
} // 結束漂浮島嶼公園場景類別。