(() => {
  'use strict';
  const { T } = StarlightStage;
  const ivory = '#fff0d6';

  function makeIsland(stage, place, marker, night) {
    const { root, group, box, oval, column, poly, beam, ring, mesh, light, animate, pick } = stage;
    const landmark = group(root);
    const water = group(root, 0, -.35, 0);
    const shoreline = column(water, place.sea, 0, .02, 0, 3.58, .12, 1, 48,
      { roughness: .34, metalness: .07, emissive: place.sea, emissiveIntensity: .14 });
    shoreline.scale.z *= .82;
    const tides = [];
    for (let i = 0; i < 3; i++) {
      const wave = ring(water, '#bcf0ee', 0, .087 + i * .002, 0, 2.63 + i * .35, .006, .36);
      wave.scale.y *= .82;
      tides.push(wave);
    }
    const ground = column(root, place.sand, 0, -.07, 0, 2.74, .51, 1.045, 21, { flatShading: true });
    ground.scale.z *= .79;
    const top = column(root, place.land, 0, .19, 0, 2.76, .072, 1, 21, { flatShading: true });
    top.scale.z *= .80;
    const markerPoint = group(root, 0, 2.8, .18);
    marker.object = markerPoint;
    const glowing = [];
    let special = null;
    const windowMaterial = { emissive: '#ffd497', emissiveIntensity: .42 };
    function lamp(p, x, y, z, color = '#ffe3ad') {
      glowing.push(oval(p, color, x, y, z, .075, .10, .071, { emissive: color, emissiveIntensity: .35 }));
    }
    function tree(parent, x, y, z, size, color, type = 'round') {
      const tree = group(parent, x, y, z);
      tree.scale.setScalar(size);
      column(tree, '#926e59', 0, .30, 0, .065, .6, .72, 7);
      if (type === 'palm') {
        for (let i = 0; i < 6; i++) {
          const frond = oval(tree, i % 2 ? '#7eaa7f' : '#5b9c78', Math.cos(i * 1.05) * .32, .68, Math.sin(i * 1.05) * .32, .43, .065, .11);
          frond.rotation.y = -i * 1.05;
        }
      } else if (type === 'fir') {
        for (let i = 0; i < 3; i++) column(tree, color, 0, .42 + i * .19, 0, .33 - i * .071, .44, 0, 8);
      } else {
        poly(tree, color, 0, .63, 0, .33, .40, .32);
        poly(tree, color, -.23, .55, .06, .22, .25, .23);
      }
    }
    function rowTrees(color, type = 'round') {
      for (let i = 0; i < 6; i++) {
        const a = .45 + i * 1.08;
        tree(root, Math.cos(a) * 2.12, .25, Math.sin(a) * 1.54, .58 + .15 * (i % 3), color, type);
      }
    }
    function roof(p, color, y, width, depth, height) {
      const points = [
        [-.52, 0, -.52], [.52, 0, -.52], [.52, 0, .52], [-.52, 0, .52],
        [-.29, .42, -.33], [.29, .42, -.33], [.29, .42, .33], [-.29, .42, .33],
        [-.37, 1, 0], [.37, 1, 0]
      ];
      const index = [0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0,
        4, 8, 9, 4, 9, 5, 5, 9, 6, 6, 9, 8, 6, 8, 7, 7, 8, 4];
      mesh(p, 'curved-roof', () => {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3));
        g.setIndex(index);
        g.computeVertexNormals();
        return g;
      }, color, 0, y, 0, width, height, depth, { side: T.DoubleSide, roughness: .64 });
      for (const z of [-.52, .52]) beam(p, color, [-width * .53, y + .09, z * depth], [width * .53, y + .09, z * depth], .034);
      beam(p, color, [-width * .39, y + height, 0], [width * .39, y + height, 0], .065);
    }

    const builders = {
      beijing() {
        rowTrees('#66866c', 'fir');
        box(root, '#e6ceb4', 0, .25, .49, 1.32, .07, 3.14);
        for (let i = 0; i < 3; i++) {
          box(landmark, '#e5d6c9', 0, .32 + i * .12, -.15, 2.65 - .18 * i, .13, 1.68 - .13 * i);
          box(landmark, ivory, 0, .30 + i * .11, 1.03 - i * .14, .7, .13, .39);
        }
        box(landmark, '#a94840', 0, .89, -.23, 1.88, .8, 1.03);
        for (let i = 0; i < 7; i++) {
          const x = -.91 + i * .3;
          column(landmark, '#ca5547', x, .85, .385, .048, .77, 1, 10);
          if (i < 6) box(landmark, '#cfa579', x + .15, .91, .308, .12, .44, .031, windowMaterial);
        }
        box(landmark, '#7c8e77', 0, 1.18, .32, 1.91, .14, .19);
        roof(landmark, '#d09a42', 1.24, 2.42, 1.6, .4);
        box(landmark, '#914a42', 0, 1.59, -.04, 1.34, .3, .76);
        roof(landmark, '#efbc64', 1.76, 1.85, 1.27, .51);
        for (const x of [-1.67, 1.67]) {
          box(root, '#ae5848', x, .48, -.97, 1.08, .44, .55);
          const gate = group(root, x, 0, -.98);
          roof(gate, '#bd8b4d', .72, 1.18, .71, .24);
          lamp(root, x, .59, -.65);
        }
        markerPoint.position.set(0, 2.53, -.12);
      },
      paris() {
        rowTrees('#819c79');
        box(root, '#e8d3b7', 0, .251, 0, 1.66, .065, 3.48);
        const metal = '#735b58', gold = '#b69371';
        const levels = [[.27, .81], [1.03, .49], [1.76, .28], [2.38, .13], [2.77, .065]];
        for (let k = 1; k < levels.length; k++) {
          const [h0, a] = levels[k - 1], [h1, b] = levels[k];
          for (const x of [-1, 1]) for (const z of [-1, 1]) {
            beam(landmark, metal, [x * a, h0, z * a], [x * b, h1, z * b], .045);
            if (k > 1 || z < 0) beam(landmark, gold, [x * a, h0, z * a], [-x * b, h1, z * b], .022);
            if (k > 1 || x < 0) beam(landmark, gold, [x * a, h0, z * a], [x * b, h1, -z * b], .022);
          }
          box(landmark, k % 2 ? '#a98a73' : metal, 0, h1, 0, b * 2 + .2, .085, b * 2 + .2);
        }
        for (const x of [-1, 1]) for (const z of [-1, 1]) beam(landmark, metal, [x * .81, .30, z * .81], [0, .97, z * .56], .038);
        beam(landmark, metal, [0, 2.74, 0], [0, 3.05, 0], .026);
        lamp(landmark, 0, 2.83, 0);
        for (let i = 0; i < 3; i++) {
          const x = -1.6 + i * .45;
          box(root, '#e5cbb7', x, .52, -1.16, .38, .55, .39);
          box(root, '#7e8897', x, .84, -1.16, .37, .12, .38);
          box(root, '#e5bd90', x, .59, -.95, .092, .15, .03, windowMaterial);
        }
        column(root, '#92bbca', 0, .27, 1.42, .30, .09);
        ring(root, ivory, 0, .33, 1.42, .30, .07);
        markerPoint.position.set(.26, 3.06, 0);
      },
      kyoto() {
        rowTrees('#bc849a');
        for (const [x,z] of [[-1.6,-.76],[1.3,-.69],[.9,1.09]]) {
          poly(root, '#9f987e', x, .30, z, .48, .38, .48);
          tree(root, x, .48, z, .75, '#dca7b5');
        }
        box(root, '#c5b7a0', 0, .255, .42, 1.16, .05, 2.6);
        for (let i = 0; i < 6; i++) {
          const z = 1.42 - i * .4;
          const gate = group(landmark, Math.sin(i * .55) * .35, i * .064, z);
          for (const x of [-.43, .43]) {
            const post = column(gate, '#c34f3e', x, .72, 0, .071, .94, .89, 10);
            post.rotation.z = x * .11;
            column(gate, '#614f55', x * 1.05, .32, 0, .088, .22, .9, 9);
          }
          box(gate, '#b23f36', 0, 1.02, 0, 1.14, .079, .14);
          box(gate, '#df7454', 0, 1.20, 0, 1.23, .116, .16);
          beam(gate, '#54434c', [-.69, 1.30, 0], [.69, 1.30, 0], .052);
          box(gate, '#ebc780', 0, 1.112, .10, .132, .13, .04);
        }
        const pagoda = group(root, .2, .31, -1.08);
        for (let i = 0; i < 3; i++) {
          const side = .84 - i * .16;
          box(pagoda, '#a05a4e', 0, .28 + i * .42, 0, side, .46, side);
          roof(pagoda, '#715a66', .44 + i * .42, side + .28, side + .29, .29);
        }
        for (const x of [-.92, .99]) {
          column(root, '#8f8179', x, .40, .94, .073, .35);
          lamp(root, x, .59, .94);
        }
        markerPoint.position.set(.39, 1.65, 1.20);
      },
      santorini() {
        for (let i = 0; i < 6; i++) {
          const x = -1.67 + i * .60, h = .4 + Math.sin(i * .55) * .83;
          poly(root, i % 2 ? '#b88978' : '#a38b87', x, .34, -.48, .87, h, 1.12);
        }
        for (const [x, y, z, w] of [[-1.35,.8,-.42,.61],[.9,1.0,-.64,.75],[1.60,.66,.26,.52],[-.75,.7,.73,.66],[.73,.62,.77,.52],[-.73,1.35,-.81,.65]]) {
          box(root, '#fff0df', x, y, z, w, .52, .63);
          box(root, '#5d8cc3', x-.085, y-.09, z+.33, .15, .28, .04);
          glowing.push(box(root, '#f8d4ad', x+.15, y+.09,z+.33,.093,.11,.037,windowMaterial));
        }
        box(landmark, '#fff2dd', -.07, 1.21, .13, .94, .77, .93);
        column(landmark, '#fff6e7', -.07, 1.67, .13, .40, .28);
        oval(landmark, '#4285c5', -.07, 1.82, .13, .443, .32, .443);
        column(landmark, '#fff4df', -.07, 2.18, .13, .018, .19);
        box(landmark, '#fff4df', -.07, 2.21, .13, .13, .026, .024);
        box(landmark, '#6097c7', -.07, 1.18, .609, .236, .36, .031);
        const mill = group(root, -1.73, .66, -.05);
        column(mill, ivory, 0, .25, 0, .24, .62, .65, 16);
        column(mill, '#ad9a88', 0, .635, 0, .24, .28, 0, 16);
        for (let i = 0; i < 4; i++) {
          const sail = group(mill, 0, .52, .23); sail.rotation.z = i * Math.PI / 2 + .45;
          box(sail, '#977a6f', 0, .25, 0, .035, .56, .027);
          box(sail, '#eadbc0', .048, .39, .014, .14, .27, .024);
        }
        tree(root, 1.49, .28, 1.06, .72, '#8a9a79');
        tree(root, -1.58, .26, 1.02, .67, '#7e9879');
        markerPoint.position.set(-.08, 2.44, .12);
      },
      iceland() {
        for (let i = 0; i < 13; i++) {
          const x = -2.1 + i * .34, h = 1.04 + Math.sin(i * .51) * .29;
          column(root, i % 3 === 0 ? '#546572' : '#657783', x, h * .50, -.57 - (i % 3) * .14, .42, h + .33, .90, 6);
          poly(root, i % 2 ? '#98aa9b' : '#d6e0dd', x, h + .08, -.55, .41, .18, .53);
        }
        oval(root, '#78c2ce', .15, .27, .61, 1.27, .035, 1.09);
        for (let i = 0; i < 9; i++) oval(landmark, i % 2 ? '#a1d6df' : '#d9f2ef', -.28 + i * .083, .77, -.13 + (i % 3) * .031, .067, .65, .10, { emissive: '#a4d7e3', emissiveIntensity: .26 });
        for (let i = 0; i < 8; i++) oval(landmark, '#e0f1ec', Math.sin(i * 2) * .52, .29 + i % 2 * .11, .18 + Math.cos(i * 5) * .21, .20, .09, .21);
        for (const [x,z] of [[-1.85,.65],[1.8,.81],[1.43,-.04],[-1.4,1.28]]) tree(root,x,.26,z,.48,'#638375','fir');
        special = group(root, .20, 1.76, -1.05);
        for (let i = 0; i < 21; i++) {
          const x = -2.0 + i * .2;
          const light = oval(special, i % 3 ? '#72e1c6' : '#a7f3d2', x, Math.cos(x * 1.4) * .27 + .45, Math.sin(x) * .28, .145, .24 + i % 4 * .06, .065,
            { emissive: '#69dec8', emissiveIntensity: .7, transparent: true, opacity: .37, depthWrite: false });
          light.rotation.z = Math.sin(x) * .3;
        }
        markerPoint.position.set(.04, 1.73, -.10);
      },
      maldives() {
        const lagoon = oval(root, '#61c5bd', .13, .224, .36, 2.48, .045, 1.58, { roughness: .33 });
        lagoon.rotation.y = .1;
        oval(root, '#f9e1b2', -.62, .255, -.41, 1.80, .12, 1.27);
        for (let i = 0; i < 7; i++) {
          const a = .22 + i * .83;
          tree(root, -.66 + Math.cos(a) * 1.45, .29, -.49 + Math.sin(a) * .85, .92 + i % 3 * .17, '#7ea886', 'palm');
        }
        for (let i = 0; i < 12; i++) {
          box(landmark, i % 2 ? '#b78d69' : '#cb9f72', .1 + .15 * i, .285, .77, .14, .081, .35);
          if (i % 3 === 0) for (const z of [.58,.96]) column(landmark, '#a07860', .1 + .15 * i, .36, z, .025, .36, 1, 8);
        }
        for (const [x,z] of [[.86,1.16],[1.59,1.12],[1.61,.26]]) {
          const hut = group(landmark, x, 0, z);
          for (const a of [-.2,.2]) for (const b of [-.20,.20]) column(hut, '#99775b', a, .23, b, .038, .35, 1, 8);
          box(hut, '#e9c48f', 0, .48, 0, .49, .35, .46);
          roof(hut, '#aa805d', .67, .66, .64, .26);
          glowing.push(box(hut, '#ffebb7', 0, .50, .24, .14, .13, .027, windowMaterial));
        }
        markerPoint.position.set(1.3, 1.19, .86);
      },
      newyork() {
        const skyline = group(root, .20, .23, -1.1);
        for (let i = 0; i < 8; i++) {
          const x = -1.54 + i * .39, h = [.66,.88,1.17,.82,.96,1.41,.77,.65][i];
          box(skyline, i % 2 ? '#a8abc2' : '#7f93a8', x, h/2, 0, .31, h, .35);
          box(skyline, '#c2c1d1', x, h, 0, .20, .15, .21);
          for (let j = 0; j < Math.floor(h / .17); j++) glowing.push(box(skyline, '#ebd4a9', x, .16 + j*.16, .181, .17, .045, .021, windowMaterial));
        }
        rowTrees('#829d88');
        const green = '#77aa9b';
        box(landmark, '#aa9484', -.35, .42, .46, .96, .34, .94);
        box(landmark, '#d8c4a9', -.35, .75, .46, .64, .57, .62);
        box(landmark, '#f0d8af', -.35, 1.04, .46, .69, .12, .66);
        const statue = group(landmark, -.35, 1.11, .46);
        column(statue, green, 0, .50, 0, .37, .97, .49, 10);
        oval(statue, green, 0, 1.02, .015, .16,.22,.145);
        for (let i = 0; i < 7; i++) {
          const a = i * Math.PI / 6;
          beam(statue, '#84bba3', [0,1.13,.018],[Math.cos(a)*.31,1.10+Math.sin(a)*.30,.023],.023);
        }
        beam(statue, green, [-.14,.73,0],[-.40,1.43,.034],.078);
        column(statue, '#669888', -.40, 1.45, .034, .075, .18, .66, 8);
        lamp(statue, -.40, 1.59, .034);
        box(statue, '#638c84', .18, .60, .22, .14, .31, .10).rotation.z = -.28;
        markerPoint.position.set(-.14, 2.96, .46);
      },
      alps() {
        const mountain = (p, x, z, size, height) => {
          const g = group(p, x, .19, z);
          g.scale.set(size, height, size);
          const vertices = [-1,0,-.73, .72,0,-.87, .95,0,.89, -.89,0,.83, -.31,.66,-.24, .31,.61,-.21, .18,.56,.38, -.49,.63,.31, -.28,1.30,-.22];
          const sides = [0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0];
          const snow = [4,8,5,5,8,6,6,8,7,7,8,4];
          for (const [key, faces, color] of [['sides',sides,'#8794a2'],['snow',snow,'#eef3ee']]) {
            mesh(g, key, () => {
              const geometry = new T.BufferGeometry();
              geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
              geometry.setIndex(faces);
              const facesGeometry = geometry.toNonIndexed();
              geometry.dispose();
              facesGeometry.computeVertexNormals();
              return facesGeometry;
            }, color, 0,0,0,1,1,1,{ side: T.DoubleSide, flatShading: true });
          }
        };
        mountain(root,-1.26,-.40,.91,1.31);
        mountain(root,1.26,-.63,.90,1.53);
        mountain(landmark,.18,-.55,1.61,2.11);
        oval(root,'#8fc6d2',.03,.241,1.26,1.05,.03,.51);
        ring(root,'#c3e1e5',.03,.272,1.26,.51,.018);
        for (let i = 0; i < 8; i++) {
          const a = i * .59; tree(root,Math.cos(a)*2.04,.25,Math.sin(a)*1.55,.56+i%3*.13,'#608c80','fir');
        }
        const hut = group(root,1.25,.2,.61);
        box(hut,'#a87965',0,.27,0,.64,.45,.47);
        roof(hut,'#a55c54',.5,.80,.62,.36);
        glowing.push(box(hut,'#ffe7b4',.16,.3,.25,.13,.14,.03,windowMaterial));
        markerPoint.position.set(-.25,3.17,-.48);
      }
    };
    builders[place.id]();
    pick(landmark, place.id);

    const clouds = group(root, 0, 1.82, -1.45);
    for (let i = 0; i < 5; i++) {
      oval(clouds, '#edf4f1', -2.2 + (i % 3) * .33 + (i > 2 ? 3.9 : 0), (i % 3) * .065, -.23 + i * .023, .43, .14, .22,
        { transparent: true, opacity: place.id === 'iceland' ? .23 : .40, depthWrite: false });
    }

    function setNight(isNight) {
      light(isNight, { sky: place.id === 'maldives' ? 0xe2fffd : 0xffead9, sun: place.id === 'iceland' ? 0xdcf3ff : 0xffdfb9 });
      shoreline.material.emissiveIntensity = isNight ? .05 : .14;
      glowing.forEach(object => { object.material.emissiveIntensity = isNight ? .96 : .34; });
      if (special) special.visible = isNight;
      clouds.visible = !isNight;
    }
    setNight(night);
    animate((time, animated) => {
      const t = animated ? time : 0;
      tides.forEach((wave, i) => { wave.position.y = .083 + i * .004 + Math.sin(t * 1.15 + i) * .013; });
      clouds.position.x = Math.sin(t * .30) * .26;
      if (special) special.rotation.z = Math.sin(t * .55) * .042;
    });
    return { setNight };
  }

  window.StarlightIslandModel = { makeIsland };
})();
