/**
 * XPLOITX 2.0 WARZONE — REALISTIC 3D APACHE GUNSHIPS, 3D MISSILES,
 * CINEMATIC GROUND BLASTS & UI HAPTICS
 */
(function () {
  "use strict";

  const prefersReducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function triggerHapticRipple(el, clientX, clientY) {
    if (prefersReducedMotion || !el) return;

    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const size = Math.max(rect.width, rect.height);
    const ripple = document.createElement("span");
    ripple.className = "wz-ripple";
    ripple.style.width = size + "px";
    ripple.style.height = size + "px";
    ripple.style.left = clientX - rect.left + "px";
    ripple.style.top = clientY - rect.top + "px";

    el.appendChild(ripple);
    setTimeout(function () {
      if (ripple.parentNode) ripple.parentNode.removeChild(ripple);
    }, 500);
  }

  function initHaptics() {
    document.addEventListener(
      "pointerdown",
      function (e) {
        const target =
          e.target &&
          e.target.closest &&
          e.target.closest(
            ".btn, .challenge-button, .wz-intel-card, .xploitx-stone-item"
          );
        if (!target) return;

        if (navigator.vibrate && e.pointerType === "touch") {
          try {
            navigator.vibrate(8);
          } catch (_) {
            // Ignore vibration permission errors
          }
        }

        triggerHapticRipple(target, e.clientX, e.clientY);
      },
      { passive: true }
    );
  }

  function init3DWarzoneScene() {
    if (prefersReducedMotion || typeof window.THREE === "undefined") return;
    const canvas = document.getElementById("warzone-3d-canvas");
    if (!canvas) return;

    const THREE = window.THREE;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance"
      });
    } catch (_) {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x161210, 0.0105);

    const camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      260
    );
    camera.position.set(0, 0, 20);

    // Dusk battlefield lighting
    const ambient = new THREE.AmbientLight(0x2b2523, 1.0);
    scene.add(ambient);

    const duskLight = new THREE.DirectionalLight(0xff8c42, 2.0);
    duskLight.position.set(-18, -6, 12);
    scene.add(duskLight);

    const skyFill = new THREE.DirectionalLight(0x94a3b8, 1.05);
    skyFill.position.set(15, 22, -14);
    scene.add(skyFill);

    // Procedural radial textures for smoke, blasts, and rotor motion blur
    function makeRadialTexture(stops) {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      const g = c.getContext("2d");
      const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
      for (let i = 0; i < stops.length; i++) {
        grad.addColorStop(stops[i][0], stops[i][1]);
      }
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    }

    // Procedural turbulent cloud texture for organic, non-circular smoke & fireballs
    function makeTurbulentTexture(isFire) {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      const g = c.getContext("2d");

      // Layer 14 offset soft lobes to break up any circular symmetry
      for (let i = 0; i < 14; i++) {
        const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.5;
        const dist = i === 0 ? 0 : 10 + Math.random() * 20;
        const cx = 64 + Math.cos(angle) * dist;
        const cy = 64 + Math.sin(angle) * dist;
        const r = 22 + Math.random() * 24;

        const grad = g.createRadialGradient(cx, cy, 1, cx, cy, r);
        if (isFire) {
          grad.addColorStop(0, "rgba(255, 245, 210, 0.45)");
          grad.addColorStop(0.45, "rgba(255, 130, 35, 0.28)");
          grad.addColorStop(1, "rgba(120, 25, 5, 0)");
        } else {
          grad.addColorStop(0, "rgba(155, 142, 134, 0.34)");
          grad.addColorStop(0.5, "rgba(75, 65, 60, 0.22)");
          grad.addColorStop(1, "rgba(20, 18, 17, 0)");
        }
        g.fillStyle = grad;
        g.beginPath();
        g.arc(cx, cy, r, 0, Math.PI * 2);
        g.fill();
      }
      return new THREE.CanvasTexture(c);
    }

    const smokeTex = makeTurbulentTexture(false);
    const fireTex = makeTurbulentTexture(true);
    const rotorBlurTex = makeRadialTexture([
      [0, "rgba(30, 34, 40, 0.05)"],
      [0.72, "rgba(45, 50, 58, 0.28)"],
      [0.92, "rgba(255, 180, 110, 0.22)"],
      [1, "rgba(0, 0, 0, 0)"]
    ]);

    // Realistic tactical matte materials
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x2b3036,
      metalness: 0.62,
      roughness: 0.5
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x171a1f,
      metalness: 0.72,
      roughness: 0.42
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x1c2836,
      metalness: 0.95,
      roughness: 0.12,
      transparent: true,
      opacity: 0.9
    });
    const exhaustCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffd28a,
      transparent: true,
      opacity: 0.95
    });

    // --- 3D CRUISE MISSILE BUILDER ---
    const mBodyGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.9, 14);
    const mNoseGeo = new THREE.ConeGeometry(0.11, 0.55, 14);
    const mFinGeo = new THREE.BoxGeometry(0.38, 0.22, 0.018);
    const mExhaustGeo = new THREE.SphereGeometry(0.11, 8, 8);

    function createMissileMesh() {
      const group = new THREE.Group();

      const hull = new THREE.Mesh(mBodyGeo, hullMat);
      hull.rotation.z = -Math.PI / 2;
      group.add(hull);

      const nose = new THREE.Mesh(mNoseGeo, darkMat);
      nose.rotation.z = -Math.PI / 2;
      nose.position.x = 1.22;
      group.add(nose);

      for (let i = 0; i < 4; i++) {
        const fin = new THREE.Mesh(mFinGeo, hullMat);
        fin.position.x = -0.78;
        fin.rotation.x = (i * Math.PI) / 2;
        fin.position.y = Math.cos(fin.rotation.x) * 0.14;
        fin.position.z = Math.sin(fin.rotation.x) * 0.14;
        group.add(fin);
      }

      const exhaust = new THREE.Mesh(mExhaustGeo, exhaustCoreMat.clone());
      exhaust.position.x = -1.02;
      exhaust.scale.set(1.8, 0.85, 0.85);
      group.add(exhaust);

      group.userData.exhaust = exhaust;
      return group;
    }

    // --- SCULPTED REALISTIC 3D APACHE GUNSHIP BUILDER ---
    // Aerodynamic fuselage profile via LatheGeometry
    const fusePoints = [
      new THREE.Vector2(0.0, 1.38),   // Nose tip
      new THREE.Vector2(0.14, 1.22),  // Radome
      new THREE.Vector2(0.28, 0.85),  // Forward fuselage
      new THREE.Vector2(0.36, 0.25),  // Mid cabin
      new THREE.Vector2(0.34, -0.35), // Aft cabin
      new THREE.Vector2(0.22, -0.85), // Tail transition
      new THREE.Vector2(0.11, -1.65), // Tail boom mid
      new THREE.Vector2(0.06, -2.55)  // Tail end
    ];
    const sculptedFuseGeo = new THREE.LatheGeometry(fusePoints, 14);
    sculptedFuseGeo.rotateZ(-Math.PI / 2);
    sculptedFuseGeo.scale(1, 0.92, 0.78);

    // Swept vertical tail fin via ExtrudeGeometry
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.45, 0);
    finShape.lineTo(0.12, 0.75);
    finShape.lineTo(-0.22, 0.75);
    finShape.closePath();
    const sweptFinGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2
    });
    sweptFinGeo.translate(0, 0, -0.025);

    const hCanopyGeo = new THREE.SphereGeometry(0.34, 14, 10);
    hCanopyGeo.scale(2.1, 0.68, 0.72);

    const hNacelleGeo = new THREE.CylinderGeometry(0.13, 0.15, 1.05, 10);
    hNacelleGeo.rotateZ(Math.PI / 2);

    const hStubWingGeo = new THREE.BoxGeometry(0.42, 0.05, 1.75);
    const hPodGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.56, 10);
    hPodGeo.rotateZ(Math.PI / 2);

    const hTurretGeo = new THREE.CylinderGeometry(0.03, 0.04, 0.45, 8);
    hTurretGeo.rotateZ(Math.PI / 2);

    const hSkidGeo = new THREE.CylinderGeometry(0.022, 0.022, 1.55, 6);
    hSkidGeo.rotateZ(Math.PI / 2);

    const hRotorDiscGeo = new THREE.CircleGeometry(1.95, 32);
    hRotorDiscGeo.rotateX(-Math.PI / 2);

    const hBladeGeo = new THREE.BoxGeometry(3.75, 0.018, 0.1);
    const hTailDiscGeo = new THREE.CircleGeometry(0.38, 20);
    const hStrobeGeo = new THREE.SphereGeometry(0.045, 6, 6);

    function createHelicopterMesh() {
      const group = new THREE.Group();

      // Sculpted aerodynamic fuselage
      const fuse = new THREE.Mesh(sculptedFuseGeo, hullMat);
      group.add(fuse);

      // Sleek tandem glass cockpit canopy
      const canopy = new THREE.Mesh(hCanopyGeo, canopyMat);
      canopy.position.set(0.46, 0.2, 0);
      canopy.rotation.z = -0.14;
      group.add(canopy);

      // Twin side turbine engine nacelles
      for (let side = -1; side <= 1; side += 2) {
        const nacelle = new THREE.Mesh(hNacelleGeo, darkMat);
        nacelle.position.set(-0.08, 0.22, side * 0.28);
        group.add(nacelle);

        const pod = new THREE.Mesh(hPodGeo, hullMat);
        pod.position.set(0.06, -0.14, side * 0.68);
        group.add(pod);

        const skid = new THREE.Mesh(hSkidGeo, darkMat);
        skid.position.set(0.15, -0.44, side * 0.28);
        group.add(skid);
      }

      // Stubby weapon wings
      const wings = new THREE.Mesh(hStubWingGeo, darkMat);
      wings.position.set(0.06, -0.04, 0);
      group.add(wings);

      // Under-chin 30mm chain gun turret
      const gun = new THREE.Mesh(hTurretGeo, darkMat);
      gun.position.set(1.12, -0.22, 0);
      gun.rotation.z = -0.12;
      group.add(gun);

      // Swept vertical tail fin + horizontal stabilator
      const tailFin = new THREE.Mesh(sweptFinGeo, hullMat);
      tailFin.position.set(-2.45, 0.04, 0);
      group.add(tailFin);

      // Main rotor mast + motion-blurred rotor disc + spinning 4-blade hub
      const rotorGroup = new THREE.Group();
      rotorGroup.position.set(0.02, 0.48, 0);

      const discMat = new THREE.MeshBasicMaterial({
        map: rotorBlurTex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const rotorDisc = new THREE.Mesh(hRotorDiscGeo, discMat);
      rotorGroup.add(rotorDisc);

      const blade1 = new THREE.Mesh(hBladeGeo, darkMat);
      const blade2 = new THREE.Mesh(hBladeGeo, darkMat);
      blade2.rotation.y = Math.PI / 2;
      rotorGroup.add(blade1, blade2);
      group.add(rotorGroup);

      // Tail rotor blur disc
      const tailDiscMat = new THREE.MeshBasicMaterial({
        map: rotorBlurTex,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const tailRotor = new THREE.Mesh(hTailDiscGeo, tailDiscMat);
      tailRotor.position.set(-2.55, 0.52, 0.07);
      group.add(tailRotor);

      // Navigation strobe light on top of tail fin
      const strobeMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 1
      });
      const strobe = new THREE.Mesh(hStrobeGeo, strobeMat);
      strobe.position.set(-2.52, 0.8, 0);
      group.add(strobe);

      // Under-chin gunfire muzzle flash mesh
      const muzzleMat = new THREE.MeshBasicMaterial({
        color: 0xffd28a,
        transparent: true,
        opacity: 0
      });
      const muzzle = new THREE.Mesh(mExhaustGeo, muzzleMat);
      muzzle.position.set(1.36, -0.25, 0);
      muzzle.scale.set(2.2, 1.0, 1.0);
      group.add(muzzle);

      group.userData = {
        mainRotor: rotorGroup,
        tailRotor: tailRotor,
        strobe: strobe,
        muzzle: muzzle,
        muzzleLife: 0
      };
      return group;
    }

    const activeMissiles = [];
    const activeHelicopters = [];
    const activeJets = [];
    const launchedJetMissiles = [];
    const smokeParticles = [];
    const blasts = [];
    const tracers3D = [];

    const MISSILE_COUNT = 3;
    const HELI_COUNT = 2;
    const JET_COUNT = 2;

    // --- SCULPTED 3D SUPERSONIC FIGHTER JET BUILDER ---
    const jetFusePoints = [
      new THREE.Vector2(0.0, 2.05),   // Sharp nose cone
      new THREE.Vector2(0.11, 1.65),  // Radome
      new THREE.Vector2(0.24, 1.05),  // Forward fuselage
      new THREE.Vector2(0.30, 0.25),  // Mid fuselage
      new THREE.Vector2(0.28, -0.85), // Aft fuselage
      new THREE.Vector2(0.21, -1.65), // Twin engine bay
      new THREE.Vector2(0.16, -1.95)  // Exhaust plane
    ];
    const jetFuseGeo = new THREE.LatheGeometry(jetFusePoints, 14);
    jetFuseGeo.rotateZ(-Math.PI / 2);
    jetFuseGeo.scale(1, 0.62, 1.12);

    const jetCanopyGeo = new THREE.SphereGeometry(0.24, 14, 10);
    jetCanopyGeo.scale(2.4, 0.62, 0.68);

    // Swept delta wing shape (XZ plane extruded in Y)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0.55, 0.18);
    wingShape.lineTo(-0.95, 1.85);
    wingShape.lineTo(-1.32, 1.85);
    wingShape.lineTo(-1.02, 0.22);
    wingShape.closePath();
    const jetWingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.04,
      bevelEnabled: false
    });
    jetWingGeo.rotateX(Math.PI / 2);

    // Tailplane (horizontal stabilizer)
    const stabShape = new THREE.Shape();
    stabShape.moveTo(-1.15, 0.16);
    stabShape.lineTo(-1.82, 0.88);
    stabShape.lineTo(-2.05, 0.88);
    stabShape.lineTo(-1.75, 0.18);
    stabShape.closePath();
    const jetStabGeo = new THREE.ExtrudeGeometry(stabShape, {
      depth: 0.03,
      bevelEnabled: false
    });
    jetStabGeo.rotateX(Math.PI / 2);

    const jetNozzleGeo = new THREE.CylinderGeometry(0.095, 0.115, 0.32, 10);
    jetNozzleGeo.rotateZ(Math.PI / 2);

    function createFighterJetMesh() {
      const group = new THREE.Group();

      const fuse = new THREE.Mesh(jetFuseGeo, hullMat);
      group.add(fuse);

      const canopy = new THREE.Mesh(jetCanopyGeo, canopyMat);
      canopy.position.set(0.72, 0.18, 0);
      canopy.rotation.z = -0.06;
      group.add(canopy);

      const afterburners = [];
      const wingMissiles = [];

      for (let side = -1; side <= 1; side += 2) {
        const wing = new THREE.Mesh(jetWingGeo, hullMat);
        wing.scale.z = side;
        wing.position.set(0.05, -0.02, 0);
        group.add(wing);

        const stab = new THREE.Mesh(jetStabGeo, darkMat);
        stab.scale.z = side;
        stab.position.set(0, -0.01, 0);
        group.add(stab);

        // Twin canted vertical tail fins
        const fin = new THREE.Mesh(sweptFinGeo, darkMat);
        fin.scale.set(0.85, 0.72, 0.8);
        fin.position.set(-1.52, 0.08, side * 0.2);
        fin.rotation.x = side * 0.28;
        group.add(fin);

        // Twin jet nozzles + glowing afterburners
        const nozzle = new THREE.Mesh(jetNozzleGeo, darkMat);
        nozzle.position.set(-1.92, -0.02, side * 0.13);
        group.add(nozzle);

        const abMat = exhaustCoreMat.clone();
        const ab = new THREE.Mesh(mExhaustGeo, abMat);
        ab.position.set(-2.14, -0.02, side * 0.13);
        ab.scale.set(2.4, 0.72, 0.72);
        group.add(ab);
        afterburners.push(ab);

        // Under-wing mounted missile (detaches visually when fired)
        const wMissile = createMissileMesh();
        wMissile.scale.setScalar(0.55);
        wMissile.position.set(-0.22, -0.14, side * 0.92);
        group.add(wMissile);
        wingMissiles.push(wMissile);
      }

      group.userData = {
        afterburners: afterburners,
        wingMissiles: wingMissiles
      };
      return group;
    }

    function spawnSmokePuff(x, y, z, scale, isDarkBlastSmoke, vxOverride, vyOverride) {
      if (smokeParticles.length > 240) return;
      const mat = new THREE.SpriteMaterial({
        map: smokeTex,
        color: isDarkBlastSmoke ? 0x463c37 : 0xb8a398,
        transparent: true,
        opacity: isDarkBlastSmoke ? 0.65 : 0.34,
        rotation: Math.random() * Math.PI * 2,
        depthWrite: false
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(x, y, z);
      const s = (0.75 + Math.random() * 0.7) * (scale || 1);
      sprite.scale.set(s, s, 1);
      sprite.userData = {
        vx: vxOverride !== undefined ? vxOverride : (Math.random() - 0.5) * 0.03,
        vy: vyOverride !== undefined ? vyOverride : (isDarkBlastSmoke ? 0.038 : 0.012) + Math.random() * 0.018,
        rotSpeed: (Math.random() - 0.5) * 0.012,
        grow: isDarkBlastSmoke ? 0.048 : 0.018,
        life: 1,
        decay: isDarkBlastSmoke
          ? 0.0065 + Math.random() * 0.004
          : 0.012 + Math.random() * 0.008,
        maxOpacity: isDarkBlastSmoke ? 0.62 : 0.32
      };
      scene.add(sprite);
      smokeParticles.push(sprite);
    }

    // Natural multi-billow cinematic explosion with color cooling & ground dust skirt
    function spawnGroundBlast(x, y, z, scale) {
      const s = scale || 1;

      // Dynamic 3D PointLight illuminating nearby smoke & sky
      const flashLight = new THREE.PointLight(0xff8c33, 8.0 * s, 30 * s);
      flashLight.position.set(x, y + 1.2 * s, z + 1.2);
      scene.add(flashLight);

      const firePuffs = [];
      // 8 boiling, rotating turbulent fireball lobes (cool from white-gold -> orange -> deep ember)
      for (let i = 0; i < 8; i++) {
        const fMat = new THREE.SpriteMaterial({
          map: fireTex,
          color: i < 2 ? 0xfff0cc : 0xff8c33,
          transparent: true,
          opacity: 0.92,
          rotation: Math.random() * Math.PI * 2,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
        const fSprite = new THREE.Sprite(fMat);
        const angle = Math.random() * Math.PI * 2;
        const spread = i === 0 ? 0 : (0.3 + Math.random() * 0.7) * s;
        fSprite.position.set(
          x + Math.cos(angle) * spread * 0.8,
          y + 0.35 * s + Math.random() * 0.85 * s,
          z + Math.sin(angle) * spread * 0.5
        );
        const baseScale = (1.1 + Math.random() * 0.8) * s;
        fSprite.scale.set(baseScale, baseScale * (0.9 + Math.random() * 0.3), 1);
        scene.add(fSprite);

        firePuffs.push({
          sprite: fSprite,
          vx: Math.cos(angle) * (0.015 + Math.random() * 0.03) * s,
          vy: (0.035 + Math.random() * 0.05) * s,
          rotSpeed: (Math.random() - 0.5) * 0.035,
          grow: (0.065 + Math.random() * 0.04) * s
        });
      }

      blasts.push({
        light: flashLight,
        puffs: firePuffs,
        life: 1,
        decay: 0.018
      });

      // Low-lying ground shockwave dust skirt (organic puffs skimming outward)
      for (let i = 0; i < 8; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        spawnSmokePuff(
          x + (Math.random() - 0.5) * 1.2 * s,
          y + 0.15 * s,
          z + (Math.random() - 0.5) * 0.8 * s,
          (1.2 + Math.random() * 0.5) * s,
          true,
          dir * (0.06 + Math.random() * 0.06) * s,
          0.008 + Math.random() * 0.012
        );
      }

      // Rising mushrooming dark smoke column
      for (let i = 0; i < 12; i++) {
        spawnSmokePuff(
          x + (Math.random() - 0.5) * 1.6 * s,
          y + 0.6 * s + Math.random() * 1.8 * s,
          z + (Math.random() - 0.5) * 1.2 * s,
          (1.6 + Math.random() * 0.9) * s,
          true
        );
      }

      // Ballistic glowing shrapnel & hot ember arcs
      for (let i = 0; i < 14; i++) {
        const sparkGeo = new THREE.BoxGeometry(0.045, 0.045, 0.26);
        const sparkMat = new THREE.MeshBasicMaterial({
          color: Math.random() > 0.35 ? 0xffb35c : 0xff5a1f,
          transparent: true,
          opacity: 1
        });
        const spark = new THREE.Mesh(sparkGeo, sparkMat);
        spark.position.set(x, y + 0.3, z);
        scene.add(spark);
        tracers3D.push({
          mesh: spark,
          vx: (Math.random() - 0.5) * 0.44,
          vy: 0.16 + Math.random() * 0.3,
          vz: (Math.random() - 0.5) * 0.28,
          gravity: -0.011,
          life: 1,
          decay: 0.022 + Math.random() * 0.012,
          isSpark: true
        });
      }
    }

    function spawnHeliTracer(x, y, z, dir) {
      const geo = new THREE.BoxGeometry(1.15, 0.05, 0.05);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd27d,
        transparent: true,
        opacity: 0.95
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      const vx = dir * (0.68 + Math.random() * 0.25);
      const vy = -(0.24 + Math.random() * 0.12);
      const vz = (Math.random() - 0.5) * 0.08;
      mesh.rotation.z = Math.atan2(vy, vx);
      scene.add(mesh);

      tracers3D.push({
        mesh: mesh,
        vx: vx,
        vy: vy,
        vz: vz,
        gravity: 0,
        life: 1,
        decay: 0.015,
        groundY: -10.5,
        isSpark: false
      });
    }

    function resetMissile(m, initial) {
      const fromLeft = Math.random() > 0.4;
      const depthZ = -(Math.random() * 26 + 40);
      const spreadX = 46 + Math.abs(depthZ) * 0.5;
      const startX = fromLeft
        ? -spreadX - (initial ? Math.random() * 20 : 6)
        : spreadX + (initial ? Math.random() * 20 : 6);
      const startY = 10 + Math.random() * 12;
      const speed = 0.24 + Math.random() * 0.12;
      const vx = fromLeft ? speed : -speed;
      const vy = -(0.07 + Math.random() * 0.05);

      m.position.set(startX, startY, depthZ);
      m.userData.vx = vx;
      m.userData.vy = vy;
      m.userData.vz = (Math.random() - 0.5) * 0.02;
      m.userData.gravity = -0.00055;
      m.userData.limitX = spreadX + 14;
      m.userData.groundY = -(8.5 + Math.random() * 3.5);

      const angle = Math.atan2(vy, vx);
      m.rotation.set(0, 0, angle);
      m.scale.setScalar(0.8 + Math.random() * 0.35);
    }

    function resetHelicopter(h, initial) {
      const fromLeft = Math.random() > 0.5;
      const depthZ = -(Math.random() * 20 + 28); // -28 to -48
      const spreadX = 42 + Math.abs(depthZ) * 0.55;
      const startX = fromLeft
        ? -spreadX - (initial ? Math.random() * 20 : 6)
        : spreadX + (initial ? Math.random() * 20 : 6);
      const baseY = 2.5 + Math.random() * 7.5;
      const dir = fromLeft ? 1 : -1;
      const speed = 0.095 + Math.random() * 0.05;

      h.position.set(startX, baseY, depthZ);
      h.rotation.set(0, fromLeft ? 0 : Math.PI, dir * -0.1);
      h.scale.setScalar(1.05 + Math.random() * 0.3);

      h.userData.dir = dir;
      h.userData.vx = dir * speed;
      h.userData.baseY = baseY;
      h.userData.bobSeed = Math.random() * Math.PI * 2;
      h.userData.limitX = spreadX + 12;
      h.userData.fireCooldown = Math.floor(40 + Math.random() * 90);
      h.userData.burstLeft = 0;
    }

    function resetFighterJet(j, initial) {
      const fromLeft = Math.random() > 0.5;
      const depthZ = -(Math.random() * 18 + 32); // -32 to -50
      const spreadX = 48 + Math.abs(depthZ) * 0.6;
      const startX = fromLeft
        ? -spreadX - (initial ? Math.random() * 24 : 8)
        : spreadX + (initial ? Math.random() * 24 : 8);
      const baseY = 5.5 + Math.random() * 7.5;
      const dir = fromLeft ? 1 : -1;
      const speed = 0.24 + Math.random() * 0.08;

      j.position.set(startX, baseY, depthZ);
      j.rotation.set(dir * -0.14, fromLeft ? 0 : Math.PI, dir * -0.04);
      j.scale.setScalar(0.95 + Math.random() * 0.22);

      j.userData.dir = dir;
      j.userData.vx = dir * speed;
      j.userData.baseY = baseY;
      j.userData.bankSeed = Math.random() * Math.PI * 2;
      j.userData.limitX = spreadX + 14;
      j.userData.missileCooldown = Math.floor(45 + Math.random() * 80);
      j.userData.missilesLeft = 2;

      for (let k = 0; k < j.userData.wingMissiles.length; k++) {
        j.userData.wingMissiles[k].visible = true;
      }
    }

    function launchJetMissile(j, sideIdx) {
      if (launchedJetMissiles.length >= 6) return;
      const ud = j.userData;
      const m = createMissileMesh();
      const side = sideIdx === 0 ? -1 : 1;
      m.position.set(
        j.position.x + ud.dir * 0.2,
        j.position.y - 0.22,
        j.position.z + side * 0.85 * j.scale.z
      );
      m.scale.setScalar(0.68 * j.scale.x);
      m.userData.vx = ud.vx * 1.35 + ud.dir * 0.06;
      m.userData.vy = -(0.09 + Math.random() * 0.05);
      m.userData.vz = (Math.random() - 0.5) * 0.015;
      m.userData.gravity = -0.0007;
      m.userData.limitX = ud.limitX + 10;
      m.userData.groundY = -(8.5 + Math.random() * 3.5);
      m.rotation.set(0, 0, Math.atan2(m.userData.vy, m.userData.vx));
      scene.add(m);
      launchedJetMissiles.push(m);
    }

    for (let i = 0; i < MISSILE_COUNT; i++) {
      const m = createMissileMesh();
      resetMissile(m, true);
      scene.add(m);
      activeMissiles.push(m);
    }

    for (let i = 0; i < HELI_COUNT; i++) {
      const h = createHelicopterMesh();
      resetHelicopter(h, true);
      scene.add(h);
      activeHelicopters.push(h);
    }

    for (let i = 0; i < JET_COUNT; i++) {
      const j = createFighterJetMesh();
      resetFighterJet(j, true);
      scene.add(j);
      activeJets.push(j);
    }

    window.addEventListener("resize", function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    let raf3d = null;
    let tick = 0;

    function animate3D() {
      if (document.hidden) {
        raf3d = null;
        return;
      }

      tick++;

      // 1. Update 3D Missiles & Ground Blasts
      for (let i = 0; i < activeMissiles.length; i++) {
        const m = activeMissiles[i];
        m.userData.vy += m.userData.gravity;
        m.position.x += m.userData.vx;
        m.position.y += m.userData.vy;
        m.position.z += m.userData.vz;

        const angle = Math.atan2(m.userData.vy, m.userData.vx);
        m.rotation.set(0, 0, angle);

        const ex = m.userData.exhaust;
        if (ex) {
          const pulse = 0.8 + Math.sin(tick * 0.45 + i * 2) * 0.25;
          ex.scale.set(1.8 * pulse, 0.85, 0.85);
        }

        if (tick % 2 === 0) {
          const tailOffset = 1.15 * m.scale.x;
          spawnSmokePuff(
            m.position.x - Math.cos(angle) * tailOffset,
            m.position.y - Math.sin(angle) * tailOffset,
            m.position.z,
            m.scale.x,
            false
          );
        }

        if (m.position.y <= m.userData.groundY) {
          spawnGroundBlast(
            m.position.x,
            m.userData.groundY,
            m.position.z,
            m.scale.x * 1.45
          );
          resetMissile(m, false);
        } else if (Math.abs(m.position.x) > m.userData.limitX) {
          resetMissile(m, false);
        }
      }

      // 2. Update Sculpted 3D Helicopters
      for (let i = 0; i < activeHelicopters.length; i++) {
        const h = activeHelicopters[i];
        const ud = h.userData;
        ud.bobSeed += 0.032;
        h.position.x += ud.vx;
        h.position.y = ud.baseY + Math.sin(ud.bobSeed) * 0.4;

        ud.mainRotor.rotation.y += 0.52;
        ud.tailRotor.rotation.z += 0.65;
        ud.strobe.material.opacity = Math.floor(tick / 20) % 2 === 0 ? 1 : 0.12;

        if (ud.muzzleLife > 0) {
          ud.muzzleLife -= 0.25;
          ud.muzzle.material.opacity = Math.max(0, ud.muzzleLife);
        }

        ud.fireCooldown--;
        if (ud.fireCooldown <= 0 && Math.abs(h.position.x) < 28) {
          ud.burstLeft = 4;
          ud.fireCooldown = Math.floor(110 + Math.random() * 130);
        }
        if (ud.burstLeft > 0 && tick % 5 === 0) {
          ud.burstLeft--;
          ud.muzzleLife = 1;
          spawnHeliTracer(
            h.position.x + ud.dir * 1.38 * h.scale.x,
            h.position.y - 0.26 * h.scale.y,
            h.position.z,
            ud.dir
          );
        }

        if (Math.abs(h.position.x) > ud.limitX) {
          resetHelicopter(h, false);
        }
      }

      // 2b. Update Sculpted 3D Fighter Jets & Wing Missiles
      for (let i = 0; i < activeJets.length; i++) {
        const j = activeJets[i];
        const ud = j.userData;
        ud.bankSeed += 0.028;
        j.position.x += ud.vx;
        j.position.y = ud.baseY + Math.sin(ud.bankSeed) * 0.65;
        j.rotation.x = ud.dir * (-0.14 + Math.cos(ud.bankSeed) * 0.12);

        for (let k = 0; k < ud.afterburners.length; k++) {
          const ab = ud.afterburners[k];
          const pulse = 0.85 + Math.sin(tick * 0.6 + i + k) * 0.3;
          ab.scale.set(2.4 * pulse, 0.72, 0.72);
        }

        if (tick % 3 === 0) {
          spawnSmokePuff(
            j.position.x - ud.dir * 2.25 * j.scale.x,
            j.position.y,
            j.position.z,
            0.55 * j.scale.x,
            false
          );
        }

        ud.missileCooldown--;
        if (ud.missileCooldown <= 0 && ud.missilesLeft > 0 && Math.abs(j.position.x) < 26) {
          const idx = 2 - ud.missilesLeft;
          ud.wingMissiles[idx].visible = false;
          launchJetMissile(j, idx);
          ud.missilesLeft--;
          ud.missileCooldown = Math.floor(35 + Math.random() * 45);
        }

        if (Math.abs(j.position.x) > ud.limitX) {
          resetFighterJet(j, false);
        }
      }

      // 2c. Update Fighter-Launched Missiles
      for (let i = launchedJetMissiles.length - 1; i >= 0; i--) {
        const m = launchedJetMissiles[i];
        m.userData.vy += m.userData.gravity;
        m.position.x += m.userData.vx;
        m.position.y += m.userData.vy;
        m.position.z += m.userData.vz;

        const angle = Math.atan2(m.userData.vy, m.userData.vx);
        m.rotation.set(0, 0, angle);

        if (tick % 2 === 0) {
          const tailOffset = 0.85 * m.scale.x;
          spawnSmokePuff(
            m.position.x - Math.cos(angle) * tailOffset,
            m.position.y - Math.sin(angle) * tailOffset,
            m.position.z,
            m.scale.x * 0.9,
            false
          );
        }

        if (m.position.y <= m.userData.groundY) {
          spawnGroundBlast(
            m.position.x,
            m.userData.groundY,
            m.position.z,
            m.scale.x * 1.65
          );
          scene.remove(m);
          launchedJetMissiles.splice(i, 1);
        } else if (Math.abs(m.position.x) > m.userData.limitX) {
          scene.remove(m);
          launchedJetMissiles.splice(i, 1);
        }
      }

      // 3. Update 3D Tracers & Shrapnel Sparks
      for (let i = tracers3D.length - 1; i >= 0; i--) {
        const t = tracers3D[i];
        t.vy += t.gravity;
        t.mesh.position.x += t.vx;
        t.mesh.position.y += t.vy;
        t.mesh.position.z += t.vz;
        t.life -= t.decay;
        t.mesh.material.opacity = Math.max(0, t.life);

        const hitGround = !t.isSpark && t.mesh.position.y <= t.groundY;
        if (hitGround) {
          spawnSmokePuff(
            t.mesh.position.x,
            t.groundY,
            t.mesh.position.z,
            0.75,
            true
          );
        }

        if (t.life <= 0 || hitGround) {
          scene.remove(t.mesh);
          t.mesh.geometry.dispose();
          t.mesh.material.dispose();
          tracers3D.splice(i, 1);
        }
      }

      // 4. Update Boiling Multi-Billow Fireball Blasts (with natural color cooling)
      for (let i = blasts.length - 1; i >= 0; i--) {
        const b = blasts[i];
        b.life -= b.decay;
        b.light.intensity = Math.max(0, b.life * b.life * 9.5 + (Math.random() - 0.5) * 1.2 * b.life);

        for (let j = 0; j < b.puffs.length; j++) {
          const p = b.puffs[j];
          p.sprite.position.x += p.vx;
          p.sprite.position.y += p.vy;
          p.vy *= 0.97;
          p.vx *= 0.96;
          p.sprite.scale.x += p.grow;
          p.sprite.scale.y += p.grow;
          p.sprite.material.rotation += p.rotSpeed;
          p.sprite.material.opacity = Math.max(0, b.life * 0.88);
          // Cool fireball from bright orange-gold down to deep ember red
          p.sprite.material.color.setRGB(
            1.0,
            Math.max(0.18, b.life * 0.65),
            Math.max(0.04, b.life * b.life * 0.35)
          );
        }

        if (b.life <= 0) {
          scene.remove(b.light);
          for (let j = 0; j < b.puffs.length; j++) {
            scene.remove(b.puffs[j].sprite);
            b.puffs[j].sprite.material.dispose();
          }
          blasts.splice(i, 1);
        }
      }

      // 5. Update 3D Smoke Contrails & Blast Plumes (with air drag & rotation)
      for (let i = smokeParticles.length - 1; i >= 0; i--) {
        const sp = smokeParticles[i];
        sp.position.x += sp.userData.vx;
        sp.position.y += sp.userData.vy;
        sp.userData.vx *= 0.985;
        sp.userData.vy *= 0.99;
        sp.scale.x += sp.userData.grow;
        sp.scale.y += sp.userData.grow;
        sp.material.rotation += sp.userData.rotSpeed || 0;
        sp.userData.life -= sp.userData.decay;
        sp.material.opacity = Math.max(
          0,
          sp.userData.life * sp.userData.maxOpacity
        );

        if (sp.userData.life <= 0) {
          scene.remove(sp);
          sp.material.dispose();
          smokeParticles.splice(i, 1);
        }
      }

      renderer.render(scene, camera);
      raf3d = requestAnimationFrame(animate3D);
    }

    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && raf3d === null) {
        raf3d = requestAnimationFrame(animate3D);
      }
    });

    raf3d = requestAnimationFrame(animate3D);
  }

  function initAtmosphereCanvas() {
    const canvas = document.getElementById("warzone-fx-canvas");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);

    const embers = [];
    const MAX_EMBERS = prefersReducedMotion ? 8 : 26;
    const colors = [
      "rgba(255, 107, 43, 0.5)",
      "rgba(251, 191, 36, 0.45)",
      "rgba(203, 213, 225, 0.2)"
    ];

    function rand(min, max) {
      return Math.random() * (max - min) + min;
    }

    function createEmber(fromBottom) {
      const isAsh = Math.random() > 0.7;
      return {
        x: rand(0, width),
        y: fromBottom ? height + rand(4, 40) : rand(0, height),
        vx: rand(0.12, 0.45),
        vy: isAsh ? rand(-0.45, -0.18) : rand(-0.95, -0.35),
        size: rand(1.0, 2.2),
        alpha: isAsh ? rand(0.12, 0.26) : rand(0.25, 0.55),
        color: isAsh ? colors[2] : colors[Math.floor(Math.random() * 2)],
        seed: rand(0, Math.PI * 2)
      };
    }

    for (let i = 0; i < MAX_EMBERS; i++) {
      embers.push(createEmber(false));
    }

    let rafId = null;

    function render() {
      if (document.hidden) {
        rafId = null;
        return;
      }

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        e.seed += 0.02;
        e.x += e.vx + Math.sin(e.seed) * 0.18;
        e.y += e.vy;

        if (e.y < -16 || e.x < -16 || e.x > width + 16) {
          embers[i] = createEmber(true);
          continue;
        }

        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
        ctx.fillStyle = e.color;
        ctx.globalAlpha = e.alpha;
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(render);
    }

    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && rafId === null) {
        rafId = requestAnimationFrame(render);
      }
    });

    rafId = requestAnimationFrame(render);
  }

  function boot() {
    initHaptics();
    initOperationsTabs();
    initGSAPAnimations();
    initModalStackingFix();
    var startEffects = function () {
      init3DWarzoneScene();
      initAtmosphereCanvas();
    };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(startEffects, { timeout: 600 });
    } else {
      window.setTimeout(startEffects, 150);
    }
  }

  function initModalStackingFix() {
    // Ensure any Bootstrap modal (even inside Vue/tab/card containers) moves to body when shown
    var observer = new MutationObserver(function (mutations) {
      mutations.forEach(function (m) {
        if (m.type === "attributes" && m.target && m.target.classList && m.target.classList.contains("modal")) {
          if (m.target.classList.contains("show") && m.target.parentElement !== document.body) {
            document.body.appendChild(m.target);
          }
        }
      });
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"], subtree: true });
  }

  function initGSAPAnimations() {
    if (
      typeof window.gsap === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      window.XploitxGSAP = {
        animateSubtracks: function () {},
        animateChallenges: function () {}
      };
      return;
    }

    var gsap = window.gsap;
    if (typeof window.ScrollTrigger !== "undefined") {
      gsap.registerPlugin(window.ScrollTrigger);
    }

    // 1. Navbar subtle tactical entry
    gsap.from(".xploitx-main-navbar .nav-item", {
      y: -10,
      opacity: 0,
      duration: 0.4,
      stagger: 0.04,
      ease: "power2.out",
      clearProps: "transform,opacity"
    });

    // 2. Home Page Hero Choreography
    if (document.querySelector(".bo-hero-split")) {
      var heroTl = gsap.timeline({ defaults: { ease: "power3.out" } });
      heroTl
        .from(".bo-hero-kicker", { x: -24, opacity: 0, duration: 0.45, clearProps: "all" })
        .from(".bo-hero-headline", { y: 24, opacity: 0, duration: 0.55, clearProps: "all" }, "-=0.25")
        .from(".bo-hero-sub", { y: 16, opacity: 0, duration: 0.45, clearProps: "all" }, "-=0.3")
        .from(".bo-hero-split .btn", { y: 14, opacity: 0, stagger: 0.08, duration: 0.4, clearProps: "all" }, "-=0.25")
        .from(".bo-hero-card", { x: 30, opacity: 0, duration: 0.55, clearProps: "all" }, "-=0.45")
        .from(".bo-hero-card-row", { x: 14, opacity: 0, stagger: 0.06, duration: 0.35, clearProps: "all" }, "-=0.3");
    }

    // 3. Home Bento Cards (ScrollTrigger stagger)
    var bentoCards = document.querySelectorAll(".bo-bento-card");
    if (bentoCards.length) {
      gsap.from(bentoCards, {
        y: 28,
        opacity: 0,
        scale: 0.97,
        duration: 0.48,
        stagger: 0.08,
        ease: "power2.out",
        clearProps: "transform,opacity",
        scrollTrigger: typeof window.ScrollTrigger !== "undefined" ? {
          trigger: ".bo-bento-grid",
          start: "top 88%",
          once: true
        } : undefined
      });
    }

    // 4. Challenges Page: Sector Emblems & Initial Cards
    var sectorItems = document.querySelectorAll(".xploitx-stone-item");
    if (sectorItems.length) {
      gsap.from(sectorItems, {
        y: 22,
        scale: 0.88,
        opacity: 0,
        duration: 0.48,
        stagger: 0.06,
        ease: "back.out(1.4)",
        clearProps: "transform,opacity"
      });
    }

    // 5. Scoreboard / Teams / Users / Auth Cards & Table Rows
    var statCards = document.querySelectorAll(".wz-stat-card, .wz-intel-card");
    if (statCards.length) {
      gsap.from(statCards, {
        y: 18,
        opacity: 0,
        duration: 0.42,
        stagger: 0.05,
        ease: "power2.out",
        clearProps: "transform,opacity"
      });
    }

    var tableRows = document.querySelectorAll("table tbody tr");
    if (tableRows.length) {
      gsap.from(tableRows, {
        x: -14,
        opacity: 0,
        duration: 0.32,
        stagger: 0.025,
        ease: "power2.out",
        clearProps: "transform,opacity"
      });
    }

    var authCards = document.querySelectorAll(".container .card, main .card");
    if (authCards.length && !document.querySelector(".bo-hero-split") && !sectorItems.length) {
      gsap.from(authCards, {
        y: 20,
        opacity: 0,
        duration: 0.45,
        stagger: 0.08,
        ease: "power2.out",
        clearProps: "transform,opacity"
      });
    }

    // Public GSAP hooks for dynamic UI updates (sector/track clicks)
    window.XploitxGSAP = {
      animateSubtracks: function () {
        var bar = document.getElementById("xploitx-stones-subtracks-bar");
        if (!bar) return;
        gsap.fromTo(
          bar,
          { y: -10, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.32, ease: "power2.out", clearProps: "transform,opacity" }
        );
        var pills = bar.querySelectorAll(".subtrack-pill, .btn");
        if (pills.length) {
          gsap.from(pills, {
            y: 8,
            opacity: 0,
            duration: 0.28,
            stagger: 0.04,
            ease: "power2.out",
            clearProps: "transform,opacity"
          });
        }
      },
      animateChallenges: function () {
        var cards = document.querySelectorAll(".challenge-button:not([style*='display: none'])");
        if (!cards.length) return;
        gsap.killTweensOf(cards);
        gsap.fromTo(
          cards,
          { y: 18, scale: 0.96, opacity: 0 },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            duration: 0.36,
            stagger: 0.035,
            ease: "power2.out",
            clearProps: "transform,opacity"
          }
        );
      }
    };
  }

  function initOperationsTabs() {
    var tabs = document.querySelectorAll(".bo-ops-tab");
    if (!tabs.length) return;
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        var targetId = tab.getAttribute("data-op");
        tabs.forEach(function (t) {
          t.classList.remove("on");
        });
        document.querySelectorAll(".bo-ops-panel").forEach(function (p) {
          p.classList.remove("on");
        });
        tab.classList.add("on");
        var panel = targetId ? document.getElementById(targetId) : null;
        if (panel) {
          panel.classList.add("on");
          if (typeof window.gsap !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            window.gsap.fromTo(
              panel,
              { x: 16, opacity: 0 },
              { x: 0, opacity: 1, duration: 0.32, ease: "power2.out", clearProps: "transform,opacity" }
            );
          }
        }
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
