import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function shadowable(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

function addRoundedBox(parent, w, h, d, r, mat, x, y, z, cast = true, receive = true) {
  const geo = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w * 0.45, h * 0.45, d * 0.45));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  return shadowable(parent.add(mesh) && mesh, cast, receive);
}

function addContactPad(parent, w, d, shadowTex) {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.75,
  });
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.18, d * 1.18), mat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.002;
  pad.renderOrder = 1;
  parent.add(pad);
}

export function buildDetailedFurniture(category, width, height, depth, mats, shadowTex, nodeName = '') {
  const g = new THREE.Group();
  g.name = `detailed:${nodeName || category}`;
  addContactPad(g, width, depth, shadowTex);

  // Local convention matching ArchLang GLB: back at -Z, front faces +Z, floor at y = 0.
  switch (category) {
    case 'double_bed': {
      // Soft woven area rug under bed (slightly wider at foot/sides, clamped flush to floor)
      const rug = new THREE.Mesh(
        new THREE.BoxGeometry(width * 1.06, 0.006, depth * 0.86),
        mats.rug
      );
      rug.position.set(0, 0.003, depth * 0.09);
      rug.receiveShadow = true;
      g.add(rug);

      // Oak plinth/base frame
      addRoundedBox(g, width * 0.98, 0.24, depth * 0.98, 0.025, mats.oak, 0, 0.14, 0);
      // Legs
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addRoundedBox(g, 0.06, 0.06, 0.06, 0.01, mats.woodDark, sx * (width * 0.43), 0.03, sz * (depth * 0.43));
        }
      }
      // Upholstered headboard at back (-Z)
      addRoundedBox(g, width, Math.min(height, 1.0), 0.09, 0.025, mats.sofaFabric, 0, Math.min(height, 1.0) * 0.5, -depth * 0.5 + 0.045);
      // Recessed vertical stitching panels on headboard
      for (let i = -1; i <= 1; i++) {
        addRoundedBox(
          g, width * 0.29, Math.min(height, 1.0) * 0.62, 0.03, 0.015,
          mats.linenWarm, i * width * 0.30, Math.min(height, 1.0) * 0.60, -depth * 0.5 + 0.095
        );
      }
      // Mattress
      addRoundedBox(g, width * 0.93, 0.23, depth * 0.90, 0.045, mats.linenWhite, 0, 0.36, 0.035);
      // Duvet / folded blanket covering lower 70%
      addRoundedBox(g, width * 0.955, 0.14, depth * 0.64, 0.055, mats.bedBlanket, 0, 0.44, depth * 0.17);
      // Top folded sheet cuff
      addRoundedBox(g, width * 0.95, 0.09, 0.22, 0.035, mats.linenWhite, 0, 0.47, -depth * 0.10);
      // Accent throw runner at foot
      addRoundedBox(g, width * 0.96, 0.045, depth * 0.19, 0.02, mats.throwWarm, 0, 0.515, depth * 0.36);

      // Two large back pillows + two smaller front cushions
      for (const sx of [-1, 1]) {
        addRoundedBox(g, width * 0.40, 0.15, 0.34, 0.06, mats.linenWhite, sx * width * 0.225, 0.54, -depth * 0.30);
        const p2 = addRoundedBox(g, width * 0.28, 0.13, 0.22, 0.05, mats.pillowAccent, sx * width * 0.21, 0.57, -depth * 0.17);
        p2.rotation.x = -0.35;
      }
      break;
    }

    case 'wardrobe': {
      // Plinth
      addRoundedBox(g, width * 0.98, 0.08, depth * 0.90, 0.008, mats.cabinetTrim, 0, 0.04, -depth * 0.02);
      // Main carcass
      addRoundedBox(g, width, height - 0.08, depth * 0.94, 0.012, mats.cabinetWhite, 0, 0.08 + (height - 0.08) * 0.5, -depth * 0.02);
      // Paneled doors
      const doors = width >= 1.7 ? 4 : 3;
      const gap = 0.008;
      const dw = (width - gap * (doors + 1)) / doors;
      for (let i = 0; i < doors; i++) {
        const dx = -width * 0.5 + gap + dw * 0.5 + i * (dw + gap);
        addRoundedBox(g, dw, height - 0.12, 0.028, 0.006, mats.cabinetFront, dx, 0.09 + (height - 0.12) * 0.5, depth * 0.47);
        // Handle bar
        const hx = i % 2 === 0 ? dx + dw * 0.36 : dx - dw * 0.36;
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.24, 10), mats.brushedSteel);
        handle.position.set(hx, height * 0.48, depth * 0.50);
        g.add(shadowable(handle));
      }
      // Subtle crown trim
      addRoundedBox(g, width + 0.01, 0.03, depth + 0.01, 0.006, mats.cabinetTrim, 0, height - 0.015, 0);
      break;
    }

    case 'sofa_l': {
      // Local back at -Z, front faces +Z; chaise arm on -X (so yaw=-180 puts it on east wall matching GLB!)
      const seatH = 0.38;
      const baseH = 0.24;
      const mainD = Math.min(0.86, depth * 0.62);
      const mainZ = -depth * 0.5 + mainD * 0.5;
      const chaiseW = Math.min(0.76, width * 0.36);
      const chaiseX = -width * 0.5 + chaiseW * 0.5;

      // Subtle legs
      const legGeo = new THREE.CylinderGeometry(0.02, 0.015, 0.07, 8);
      for (const [lx, lz] of [
        [-width * 0.44, -depth * 0.42], [width * 0.44, -depth * 0.42],
        [-width * 0.44, depth * 0.42], [width * 0.44, mainZ + mainD * 0.38],
        [chaiseX + chaiseW * 0.4, depth * 0.42],
      ]) {
        const leg = new THREE.Mesh(legGeo, mats.woodDark);
        leg.position.set(lx, 0.035, lz);
        g.add(shadowable(leg));
      }

      // Main sofa base
      addRoundedBox(g, width, baseH, mainD, 0.03, mats.sofaFabric, 0, 0.06 + baseH * 0.5, mainZ);
      // Chaise extension base
      addRoundedBox(g, chaiseW, baseH, depth, 0.03, mats.sofaFabric, chaiseX, 0.06 + baseH * 0.5, 0);

      // Backrest (-Z)
      addRoundedBox(g, width, height * 0.88, 0.19, 0.045, mats.sofaFabric, 0, 0.06 + height * 0.44, -depth * 0.5 + 0.095);
      // Armrests (-X and +X)
      addRoundedBox(g, 0.15, height * 0.66, depth * 0.72, 0.04, mats.sofaFabric, -width * 0.5 + 0.075, 0.06 + height * 0.33, -depth * 0.14);
      addRoundedBox(g, 0.15, height * 0.66, mainD, 0.04, mats.sofaFabric, width * 0.5 - 0.075, 0.06 + height * 0.33, mainZ);

      // Seat cushions
      addRoundedBox(g, chaiseW - 0.14, 0.14, depth - 0.24, 0.045, mats.sofaCushion, chaiseX + 0.06, seatH, 0.06);
      const remW = width - chaiseW - 0.17;
      for (let i = 0; i < 2; i++) {
        const cw = remW * 0.49;
        const cx = -width * 0.5 + chaiseW + 0.01 + cw * 0.5 + i * (cw + 0.015);
        addRoundedBox(g, cw, 0.14, mainD - 0.22, 0.045, mats.sofaCushion, cx, seatH, mainZ + 0.07);
      }

      // Back cushions
      for (let i = 0; i < 3; i++) {
        const cw = (width - 0.36) / 3;
        const cx = -width * 0.5 + 0.18 + cw * 0.5 + i * cw;
        const bc = addRoundedBox(g, cw - 0.03, 0.36, 0.16, 0.055, mats.sofaCushion, cx, 0.60, -depth * 0.5 + 0.26);
        bc.rotation.x = -0.18;
      }
      // Throw pillows
      const p1 = addRoundedBox(g, 0.34, 0.30, 0.11, 0.045, mats.pillowAccent, -width * 0.36, 0.60, -depth * 0.5 + 0.38);
      p1.rotation.set(-0.22, 0.45, 0.08);
      const p2 = addRoundedBox(g, 0.32, 0.28, 0.10, 0.045, mats.throwWarm, width * 0.34, 0.59, -depth * 0.5 + 0.38);
      p2.rotation.set(-0.22, -0.45, -0.06);
      break;
    }

    case 'sofa': {
      const legGeo = new THREE.CylinderGeometry(0.02, 0.014, 0.07, 8);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const leg = new THREE.Mesh(legGeo, mats.woodDark);
          leg.position.set(sx * width * 0.44, 0.035, sz * depth * 0.40);
          g.add(shadowable(leg));
        }
      }
      addRoundedBox(g, width, 0.24, depth, 0.03, mats.sofaFabric, 0, 0.18, 0);
      addRoundedBox(g, width, height * 0.88, 0.18, 0.045, mats.sofaFabric, 0, 0.06 + height * 0.44, -depth * 0.5 + 0.09);
      for (const sx of [-1, 1]) {
        addRoundedBox(g, 0.15, height * 0.66, depth, 0.04, mats.sofaFabric, sx * (width * 0.5 - 0.075), 0.06 + height * 0.33, 0);
      }
      const seats = width >= 1.8 ? 3 : 2;
      const innerW = width - 0.32;
      const sw = innerW / seats;
      for (let i = 0; i < seats; i++) {
        const cx = -innerW * 0.5 + sw * 0.5 + i * sw;
        addRoundedBox(g, sw - 0.018, 0.14, depth - 0.20, 0.045, mats.sofaCushion, cx, 0.37, 0.08);
        const bc = addRoundedBox(g, sw - 0.025, 0.36, 0.15, 0.055, mats.sofaCushion, cx, 0.59, -depth * 0.5 + 0.25);
        bc.rotation.x = -0.18;
      }
      const p1 = addRoundedBox(g, 0.32, 0.28, 0.10, 0.04, mats.pillowAccent, -width * 0.34, 0.58, -depth * 0.5 + 0.36);
      p1.rotation.set(-0.22, 0.5, 0.06);
      const p2 = addRoundedBox(g, 0.30, 0.26, 0.10, 0.04, mats.throwWarm, width * 0.34, 0.57, -depth * 0.5 + 0.36);
      p2.rotation.set(-0.22, -0.45, -0.06);
      break;
    }

    case 'tv_unit': {
      const cabH = 0.44;
      // Legs
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addRoundedBox(g, 0.04, 0.10, 0.04, 0.008, mats.woodDark, sx * (width * 0.44), 0.05, sz * (depth * 0.34));
        }
      }
      // Credenza body
      addRoundedBox(g, width, cabH - 0.08, depth * 0.94, 0.012, mats.oak, 0, 0.10 + (cabH - 0.08) * 0.5, -depth * 0.02);
      // Slatted/paneled door fronts
      const doors = Math.max(2, Math.round(width / 0.45));
      const dw = (width - 0.04) / doors;
      for (let i = 0; i < doors; i++) {
        const dx = -width * 0.5 + 0.02 + dw * 0.5 + i * dw;
        addRoundedBox(g, dw - 0.012, cabH - 0.13, 0.02, 0.005, i === Math.floor(doors / 2) ? mats.cabinetTrim : mats.cabinetFront, dx, 0.28, depth * 0.45);
      }
      // Flat screen TV
      const tvW = Math.min(width * 0.78, 1.32);
      const tvH = Math.min(height - cabH - 0.04, tvW * 0.56);
      // Stand neck & base
      addRoundedBox(g, tvW * 0.34, 0.018, 0.18, 0.004, mats.metalDark, 0, cabH + 0.02, 0);
      addRoundedBox(g, 0.06, 0.12, 0.03, 0.004, mats.metalDark, 0, cabH + 0.08, -0.04);
      // Bezel + screen panel
      const tvY = cabH + 0.11 + tvH * 0.5;
      addRoundedBox(g, tvW, tvH, 0.032, 0.006, mats.metalDark, 0, tvY, -0.03);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(tvW - 0.03, tvH - 0.03), mats.tvScreen);
      screen.position.set(0, tvY, -0.013);
      g.add(screen);
      break;
    }

    case 'counter': {
      const topH = 0.04;
      const bodyH = height - topH;
      addRoundedBox(g, width, 0.09, depth * 0.88, 0.005, mats.cabinetTrim, 0, 0.045, -depth * 0.04);
      addRoundedBox(g, width - 0.004, bodyH - 0.09, depth * 0.94, 0.006, mats.cabinetWhite, 0, 0.09 + (bodyH - 0.09) * 0.5, -depth * 0.02);
      // Drawer & door front
      addRoundedBox(g, width - 0.02, 0.18, 0.02, 0.004, mats.cabinetFront, 0, bodyH - 0.11, depth * 0.455);
      addRoundedBox(g, width - 0.02, bodyH - 0.31, 0.02, 0.004, mats.cabinetFront, 0, 0.09 + (bodyH - 0.31) * 0.5, depth * 0.455);
      // Metal handles
      addRoundedBox(g, 0.12, 0.014, 0.02, 0.004, mats.brushedSteel, 0, bodyH - 0.11, depth * 0.478);
      addRoundedBox(g, 0.12, 0.014, 0.02, 0.004, mats.brushedSteel, 0, bodyH - 0.32, depth * 0.478);
      // Quartz countertop
      addRoundedBox(g, width + 0.004, topH, depth + 0.02, 0.006, mats.stoneLight, 0, bodyH + topH * 0.5, 0.01);
      // Low backsplash lip
      addRoundedBox(g, width, 0.06, 0.02, 0.003, mats.stoneLight, 0, height + 0.03, -depth * 0.5 + 0.01);
      break;
    }

    case 'kitchen_sink': {
      const counterH = Math.min(0.90, height - 0.22);
      const topH = 0.04;
      const bodyH = counterH - topH;
      addRoundedBox(g, width, 0.09, depth * 0.88, 0.005, mats.cabinetTrim, 0, 0.045, -depth * 0.04);
      addRoundedBox(g, width - 0.004, bodyH - 0.09, depth * 0.94, 0.006, mats.cabinetWhite, 0, 0.09 + (bodyH - 0.09) * 0.5, -depth * 0.02);
      for (const sx of [-1, 1]) {
        addRoundedBox(g, width * 0.48 - 0.01, bodyH - 0.12, 0.02, 0.004, mats.cabinetFront, sx * width * 0.245, 0.09 + (bodyH - 0.12) * 0.5, depth * 0.455);
        addRoundedBox(g, 0.014, 0.11, 0.02, 0.004, mats.brushedSteel, sx * 0.035, bodyH - 0.12, depth * 0.478);
      }
      addRoundedBox(g, width + 0.004, topH, depth + 0.02, 0.006, mats.stoneLight, 0, bodyH + topH * 0.5, 0.01);
      // Recessed stainless basin rim & dark interior
      addRoundedBox(g, width * 0.78, 0.016, depth * 0.62, 0.008, mats.brushedSteel, 0, counterH + 0.004, 0.02);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(width * 0.68, 0.018, depth * 0.50), mats.metalDark);
      inner.position.set(0, counterH + 0.005, 0.02);
      g.add(inner);
      // Gooseneck faucet
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.20, 12), mats.chrome);
      post.position.set(0, counterH + 0.10, -depth * 0.28);
      g.add(shadowable(post));
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.011, 10, 18, Math.PI), mats.chrome);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(0, counterH + 0.20, -depth * 0.28 + 0.065);
      g.add(shadowable(arch));
      break;
    }

    case 'stove': {
      const topH = 0.035;
      const bodyH = height - topH;
      addRoundedBox(g, width, 0.08, depth * 0.90, 0.005, mats.metalDark, 0, 0.04, -depth * 0.03);
      addRoundedBox(g, width - 0.004, bodyH - 0.08, depth * 0.95, 0.008, mats.brushedSteel, 0, 0.08 + (bodyH - 0.08) * 0.5, -depth * 0.015);
      // Oven dark glass front + handle
      addRoundedBox(g, width * 0.86, bodyH * 0.58, 0.025, 0.006, mats.tvScreen, 0, bodyH * 0.40, depth * 0.465);
      const ovH = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, width * 0.72, 10), mats.chrome);
      ovH.rotation.z = Math.PI / 2;
      ovH.position.set(0, bodyH * 0.67, depth * 0.50);
      g.add(shadowable(ovH));
      // Control knobs
      for (let i = 0; i < 4; i++) {
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.022, 12), mats.chrome);
        knob.rotation.x = Math.PI / 2;
        knob.position.set(-width * 0.30 + i * width * 0.20, bodyH * 0.86, depth * 0.48);
        g.add(knob);
      }
      // Glass induction/gas cooktop surface
      addRoundedBox(g, width - 0.006, topH, depth * 0.96, 0.005, mats.metalDark, 0, bodyH + topH * 0.5, 0);
      // 4 burner rings
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.055, 0.072, 24),
            new THREE.MeshBasicMaterial({ color: 0x3b3f44, side: THREE.DoubleSide })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(sx * width * 0.22, height + 0.003, sz * depth * 0.21);
          g.add(ring);
        }
      }
      break;
    }

    case 'fridge': {
      addRoundedBox(g, width, 0.06, depth * 0.90, 0.005, mats.metalDark, 0, 0.03, -depth * 0.03);
      // Main stainless body
      addRoundedBox(g, width - 0.006, height - 0.06, depth * 0.90, 0.018, mats.brushedSteel, 0, 0.06 + (height - 0.06) * 0.5, -depth * 0.04);
      // Upper fridge & lower freezer doors
      addRoundedBox(g, width - 0.012, (height - 0.12) * 0.62, 0.048, 0.012, mats.brushedSteel, 0, height * 0.665, depth * 0.45);
      addRoundedBox(g, width - 0.012, (height - 0.12) * 0.35, 0.048, 0.012, mats.brushedSteel, 0, height * 0.22, depth * 0.45);
      // Tall chrome handles
      for (const [hy, hh] of [[height * 0.62, 0.44], [height * 0.30, 0.24]]) {
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, hh, 10), mats.chrome);
        handle.position.set(width * 0.36, hy, depth * 0.495);
        g.add(shadowable(handle));
      }
      break;
    }

    case 'bar_counter': {
      const topH = 0.048;
      const bodyH = height - topH;
      // Recessed cabinet body facing -Z (kitchen side), stone overhang on +Z (living/dining side)
      addRoundedBox(g, width - 0.06, 0.09, depth * 0.62, 0.005, mats.cabinetTrim, 0, 0.045, -depth * 0.14);
      addRoundedBox(g, width - 0.04, bodyH - 0.09, depth * 0.68, 0.01, mats.oak, 0, 0.09 + (bodyH - 0.09) * 0.5, -depth * 0.12);
      // Thick waterfall stone countertop
      addRoundedBox(g, width, topH, depth, 0.008, mats.stoneLight, 0, bodyH + topH * 0.5, 0);
      addRoundedBox(g, 0.048, height, depth, 0.006, mats.stoneLight, -width * 0.5 + 0.024, height * 0.5, 0);
      addRoundedBox(g, 0.048, height, depth, 0.006, mats.stoneLight, width * 0.5 - 0.024, height * 0.5, 0);
      // Decorative minimalist bowl on island
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.075, 0.055, 24), mats.ceramic);
      bowl.position.set(0.1, height + 0.028, -0.02);
      g.add(shadowable(bowl));
      break;
    }

    case 'washer': {
      addRoundedBox(g, width, height - 0.02, depth * 0.96, 0.018, mats.ceramic, 0, (height - 0.02) * 0.5, -depth * 0.01);
      // Top lid seam
      addRoundedBox(g, width + 0.002, 0.025, depth, 0.008, mats.ceramic, 0, height - 0.012, 0);
      // Control panel band
      addRoundedBox(g, width * 0.92, 0.12, 0.02, 0.005, mats.stoneLight, 0, height - 0.10, depth * 0.48);
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 16), mats.chrome);
      dial.rotation.x = Math.PI / 2;
      dial.position.set(0, height - 0.10, depth * 0.495);
      g.add(dial);
      // Circular drum door
      const ring = new THREE.Mesh(new THREE.TorusGeometry(Math.min(width, height) * 0.25, 0.022, 12, 28), mats.chrome);
      ring.position.set(0, height * 0.44, depth * 0.48);
      g.add(shadowable(ring));
      const drum = new THREE.Mesh(new THREE.CircleGeometry(Math.min(width, height) * 0.23, 28), mats.tvScreen);
      drum.position.set(0, height * 0.44, depth * 0.478);
      g.add(drum);
      break;
    }

    case 'shower': {
      // Tiled shower tray curb
      addRoundedBox(g, width, 0.045, depth, 0.008, mats.stoneLight, 0, 0.022, 0);
      // Drain grate
      const drain = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.006, 0.11), mats.chrome);
      drain.position.set(-width * 0.05, 0.048, -depth * 0.05);
      g.add(drain);
      // Tempered glass screens on exposed +X and +Z sides (shower sits in top-left corner)
      const gH = Math.min(height, 1.98);
      const glassX = new THREE.Mesh(new THREE.BoxGeometry(0.012, gH - 0.05, depth - 0.02), mats.glassShower);
      glassX.position.set(width * 0.5 - 0.012, 0.045 + (gH - 0.05) * 0.5, 0);
      g.add(glassX);
      const glassZ = new THREE.Mesh(new THREE.BoxGeometry(width - 0.02, gH - 0.05, 0.012), mats.glassShower);
      glassZ.position.set(0, 0.045 + (gH - 0.05) * 0.5, depth * 0.5 - 0.012);
      g.add(glassZ);
      // Top chrome framing rails
      addRoundedBox(g, 0.026, 0.026, depth, 0.004, mats.chrome, width * 0.5 - 0.012, gH, 0);
      addRoundedBox(g, width, 0.026, 0.026, 0.004, mats.chrome, 0, gH, depth * 0.5 - 0.012);
      // Corner post
      addRoundedBox(g, 0.028, gH, 0.028, 0.004, mats.chrome, width * 0.5 - 0.012, gH * 0.5, depth * 0.5 - 0.012);
      // Shower column + rain head on west (-X) wall
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.15, 10), mats.chrome);
      col.position.set(-width * 0.5 + 0.05, 1.38, -depth * 0.12);
      g.add(shadowable(col));
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.018, 0.018), mats.chrome);
      arm.position.set(-width * 0.5 + 0.18, 1.94, -depth * 0.12);
      g.add(shadowable(arm));
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.016, 20), mats.chrome);
      head.position.set(-width * 0.5 + 0.30, 1.92, -depth * 0.12);
      g.add(shadowable(head));
      break;
    }

    case 'wc': {
      // Ceramic tank against -Z wall
      addRoundedBox(g, width * 0.90, height * 0.84, 0.19, 0.025, mats.ceramic, 0, height * 0.55, -depth * 0.5 + 0.10);
      // Flush button
      const btn = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.01, 0.04), mats.chrome);
      btn.position.set(0, height * 0.975, -depth * 0.5 + 0.10);
      g.add(btn);
      // Pedestal base
      addRoundedBox(g, width * 0.62, 0.36, depth * 0.66, 0.05, mats.ceramic, 0, 0.18, 0.04);
      // Rounded bowl & seat lid
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.44, width * 0.34, 0.16, 24), mats.ceramic);
      bowl.scale.set(1, 1, 1.24);
      bowl.position.set(0, 0.35, 0.11);
      g.add(shadowable(bowl));
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.42, width * 0.42, 0.032, 24), mats.ceramic);
      lid.scale.set(1, 1, 1.22);
      lid.position.set(0, 0.435, 0.11);
      g.add(shadowable(lid));
      break;
    }

    case 'basin': {
      // Floating vanity cabinet
      addRoundedBox(g, width, 0.52, depth * 0.92, 0.012, mats.cabinetWhite, 0, 0.55, -depth * 0.03);
      addRoundedBox(g, width - 0.03, 0.22, 0.02, 0.005, mats.cabinetFront, 0, 0.67, depth * 0.44);
      addRoundedBox(g, width - 0.03, 0.22, 0.02, 0.005, mats.cabinetFront, 0, 0.42, depth * 0.44);
      addRoundedBox(g, 0.14, 0.012, 0.02, 0.004, mats.chrome, 0, 0.72, depth * 0.465);
      addRoundedBox(g, 0.14, 0.012, 0.02, 0.004, mats.chrome, 0, 0.47, depth * 0.465);
      // Porcelain basin counter
      addRoundedBox(g, width + 0.02, 0.06, depth + 0.02, 0.012, mats.ceramic, 0, 0.84, 0);
      // Faucet
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.11, 10), mats.chrome);
      spout.position.set(0, 0.92, -depth * 0.30);
      g.add(shadowable(spout));
      // Basin depression illusion
      const sinkHole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.01, 20), mats.stoneLight);
      sinkHole.scale.set(1.3, 1, 0.9);
      sinkHole.position.set(0, 0.868, 0.03);
      g.add(sinkHole);
      break;
    }

    default:
      return null;
  }

  return g;
}
