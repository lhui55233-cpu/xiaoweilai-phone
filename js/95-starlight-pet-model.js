(() => {
  'use strict';
  const { T } = StarlightStage;
  function makeRoom(stage, data) {
    const { root, group, box, oval, column, ring, beam, pick, light, animate, redraw } = stage;
    const wood = '#d7a878', cream = '#ffeed7', leaf = '#818e72', cocoa = '#62493f';
    const floor = group(root, 0, -.23, 0);
    box(floor, '#9296b6', 0, -.15, 0, 5.7, .28, 4.72);
    for (let i = 0; i < 12; i++) box(floor, i % 3 === 0 ? '#e7c294' : '#f1d1ab', -2.62 + i * .477, .04, 0, .465, .14, 4.63);
    box(root, '#ead1c0', 0, 1.28, -2.29, 5.7, 2.94, .13);
    box(root, '#e0b9a6', -2.82, 1.28, -.6, .14, 2.94, 3.45);
    box(root, cream, 0, .02, -2.19, 5.62, .28, .13);
    box(root, cream, -2.72, .02, -.58, .13, .28, 3.23);
    const sky = box(root, '#a8bfe8', .06, 1.62, -2.199, 1.85, 1.33, .035, { emissive: '#a5b5e6', emissiveIntensity: .45 });
    oval(root, '#ffe5ab', .62, 1.98, -2.17, .16, .16, .035, { emissive: '#ffe8b3', emissiveIntensity: .6 });
    for (let i = 0; i < 6; i++) oval(root, '#c7c8e0', -.72 + i * .29, 1.25 + (i % 3) * .1, -2.163, .27, .14, .03);
    for (const x of [-.89, .06, 1.01]) box(root, cream, x, 1.62, -2.12, .085, 1.53, .09);
    for (const y of [.93, 1.59, 2.33]) box(root, cream, .06, y, -2.12, 2, .085, .09);
    box(root, wood, .06, .88, -2.04, 2.1, .1, .26);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) oval(root, i % 2 ? '#b6a6c1' : '#c7afc7', side * (.94 + .07 * i), 1.68, -1.99, .095, .76, .09);
    }
    const bed = group(root, -1.77, .08, -.8);
    oval(bed, '#a785a8', 0, 0, 0, .92, .25, .7);
    oval(bed, '#d5b7d4', 0, .16, .03, .83, .15, .61);
    oval(bed, cream, -.28, .28, -.17, .39, .18, .31);
    box(root, wood, 1.87, .25, -1.5, .83, .86, .75);
    box(root, cream, 1.87, .72, -1.5, .94, .10, .83);
    for (const y of [.14, .43]) {
      box(root, '#eed8bc', 1.87, y, -1.11, .67, .24, .04);
      oval(root, '#9b786c', 1.87, y, -1.072, .09, .03, .04);
    }
    column(root, cocoa, 1.86, .94, -1.51, .045, .37);
    column(root, '#ffdbac', 1.86, 1.21, -1.51, .25, .3, .56, 28, { emissive: '#f5aa68', emissiveIntensity: .53 });
    column(root, '#b98e7a', -2.24, .08, 1.06, .25, .43, 1.22, 14);
    for (let i = 0; i < 6; i++) {
      const x = -2.24 + Math.cos(i * 1.3) * .24, z = 1.06 + Math.sin(i * 1.3) * .22, y = .5 + (i % 3) * .12;
      beam(root, leaf, [-2.24, .24, 1.06], [x, y, z], .018);
      oval(root, i % 2 ? '#8ba288' : '#647f68', x, y, z, .14, .22, .12).rotation.z = (x + 2.24) * -2;
    }
    oval(root, '#e5cabc', .25, -.099, .52, 2.06, .043, 1.49);
    oval(root, '#f6e4ce', .25, -.07, .52, 1.93, .043, 1.37);
    const shadow = oval(root, '#b69498', .17, -.023, .48, .8, .015, .6, { transparent: true, opacity: .34, depthWrite: false });
    column(root, '#91a3bf', 1.63, .035, 1.23, .31, .18, 1.16, 30);
    column(root, '#87d0da', 1.63, .131, 1.23, .297, .021, 1, 30, { roughness: .2 });
    ring(root, '#d7f2f0', 1.63, .143, 1.23, .32, .085);
    column(root, '#d08a7c', 1.0, .023, 1.61, .26, .16, 1.2, 30);
    ring(root, '#ffe1c8', 1.0, .11, 1.61, .29, .075);
    for (let i = 0; i < 7; i++) oval(root, '#aa7555', 1 + Math.sin(i * 2) * .16, .116, 1.61 + Math.cos(i * 2) * .15, .055, .039, .052);
    const ball = oval(root, '#d7807e', -1.18, .17, 1.25, .235, .235, .235);
    const stripe = ring(ball, '#ffe0ab', 0, 0, 0, 1, .08);
    stripe.rotation.x = .72;
    const pet = group(root, .19, -.025, .47);
    const kind = data.kind || 'cat';
    const dog = kind === 'dog', rabbit = kind === 'rabbit';
    const coat = dog ? '#c99061' : rabbit ? '#d9c3cd' : '#e6a367';
    const dark = dog ? '#976148' : rabbit ? '#a9849e' : '#bd7048';
    const fluff = dog ? '#ffdfb1' : '#fff1d8';
    const paw = '#583742';
    const rig = group(pet);
    const body = group(rig, 0, .59, -.04);
    oval(body, coat, 0, 0, 0, .60, .51, .75);
    oval(body, fluff, 0, -.015, .38, .445, .45, .47);
    const legs = [];
    for (const x of [-.39, .39]) for (const z of [-.42, .39]) {
      const leg = group(rig, x, .38, z);
      oval(leg, coat, 0, -.105, 0, .22, .31, .23);
      oval(leg, fluff, 0, -.254, .075, .225, .13, .28);
      legs.push(leg);
    }
    const head = group(rig, 0, 1.13, .35);
    oval(head, coat, 0, .12, 0, .65, .54, .52);
    for (const x of [-.405, .405]) oval(head, fluff, x, -.012, .105, .245, .235, .35);
    const ears = [];
    for (const s of [-1, 1]) {
      const ear = group(head, s * (dog ? .49 : .40), dog ? .32 : .49, -.02);
      if (dog || rabbit) {
        oval(ear, dark, s * .13, rabbit ? .29 : -.11, 0, .185, rabbit ? .50 : .40, .147);
        oval(ear, '#eaa399', s * .13, rabbit ? .31 : -.13, .11, .105, rabbit ? .33 : .23, .045);
      } else {
        const shape = new T.Shape();
        shape.moveTo(-.24, -.12);
        shape.quadraticCurveTo(-.19, .44, -.06, .43);
        shape.quadraticCurveTo(.035, .43, .24, -.11);
        shape.closePath();
        stage.mesh(ear, 'cat-ear', () => new T.ExtrudeGeometry(shape, { depth: .14, bevelThickness: .08, bevelSize: .08, bevelSegments: 3, steps: 1 }), dark, 0, 0, -.08, 1, 1, 1);
        stage.mesh(ear, 'cat-ear', () => null, '#eba79c', 0, .014, .071, .64, .65, .33);
      }
      ears.push(ear);
    }
    if (!dog && !rabbit) {
      for (let i = -1; i <= 1; i++) {
        oval(head, dark, i * .13, .465 - Math.abs(i) * .023, .315, .036, .13, .026).rotation.x = -.66;
      }
    }
    const eyes = [];
    for (const x of [-.265, .265]) {
      const eye = group(head, x, .147, .462);
      eye.rotation.y = x * 1.1;
      oval(eye, '#483043', 0, 0, 0, .106, .142, .055);
      oval(eye, dog ? '#854f40' : '#79668a', 0, -.029, .047, .066, .087, .021);
      oval(eye, '#fff8e4', -.026, .048, .053, .032, .036, .015);
      oval(eye, '#ffe3bf', .037, -.044, .050, .018, .018, .011);
      eyes.push(eye);
      oval(head, '#ed9a8c', x * 1.62, -.025, .401, .093, .050, .036).rotation.y = x;
    }
    oval(head, fluff, 0, -.106, .414, .25, .155, .225);
    oval(head, dog ? '#53303a' : '#aa636c', 0, -.05, .616, .09, .064, .047);
    for (const s of [-1, 1]) beam(head, paw, [0, -.153, .624], [s * .072, -.172, .603], .013);
    if (!dog && !rabbit) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
      beam(head, '#a06e67', [s * .46, -.11 + i * .06, .38], [s * .70, -.134 + i * .12, .41], .01);
    }
    const ribbon = group(rig, 0, .84, .39);
    ring(ribbon, '#a486be', 0, 0, -.1, .416, .1);
    oval(ribbon, '#f5cf8d', 0, -.083, .322, .10, .105, .075, { metalness: .21, roughness: .35 });
    const tail = group(rig, 0, .59, -.66);
    const tailCurve = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(.16, .11, -.24),
      new T.Vector3(.32, .25, -.37), new T.Vector3(.29, .43, -.36), new T.Vector3(.17, .5, -.32)]);
    if (rabbit) oval(tail, fluff, 0, .03, -.13, .23, .20, .22);
    else {
      stage.mesh(tail, 'tail', () => new T.TubeGeometry(tailCurve, 18, dog ? .105 : .085, 8, false), dark, 0, 0, 0, 1, 1, 1);
      oval(tail, dark, .17, .5, -.32, .09, .09, .09);
    }
    const bubbles = [];
    for (let i = 0; i < 9; i++) bubbles.push(oval(rig, '#e9e7ff', 0, 0, 0, .09, .09, .09, { transparent: true, opacity: .75 }));
    pick(pet, 'pat');
    let action = '', started = 0, sleeping = false, away = false;
    function status(state) {
      sleeping = !!state.sleeping;
      away = state.xwlWalkUntil > Date.now();
      pet.visible = !away || action === 'walk';
      shadow.visible = pet.visible;
      const hour = new Date().getHours();
      const night = hour < 6 || hour >= 19;
      light(night);
      sky.material.emissiveIntensity = night ? .18 : .45;
      redraw();
    }
    status(data);
    animate((time, animated) => {
      if (!started) started = time;
      const elapsed = time - started;
      const active = elapsed < 2.5;
      const playing = active && action === 'play', walking = active && action === 'walk';
      const snacking = active && (action === 'feed' || action === 'water');
      const cuddling = active && action === 'pat';
      const n = animated ? time : 0;
      if (!active && away) pet.visible = shadow.visible = false;
      const stroll = animated && !sleeping && time % 21 > 17;
      rig.rotation.y = walking ? -.92 : playing ? Math.sin(elapsed * 3) * 1.3 : stroll ? Math.sin(time * 1.2) * .85 : .11 * Math.sin(n * 1.4);
      pet.position.x = sleeping ? -1.72 : walking ? .2 - Math.min(1, elapsed / 1.5) * 2.05 : .19 + (stroll ? Math.sin(time * 1.2) * .55 : 0);
      pet.position.z = sleeping ? -.73 : snacking ? .96 : .47;
      pet.position.y = sleeping ? .22 : playing && animated ? Math.abs(Math.sin(elapsed * 4)) * .25 : -.025;
      shadow.position.x = pet.position.x;
      shadow.position.z = pet.position.z;
      rig.scale.setScalar(1 + .033 * Math.min(6, Math.max(0, (data.level || 1) - 1)));
      rig.scale.y *= sleeping ? .62 : 1;
      head.rotation.x = snacking ? .34 + Math.sin(n * 12) * .08 : sleeping ? .20 : -.04 + .045 * Math.sin(n * 2.1);
      head.rotation.z = cuddling ? -.17 : .042 * Math.cos(n * 1.4);
      body.scale.y = 1 + Math.sin(n * 2.8) * .028;
      tail.rotation.y = Math.sin(n * (cuddling || playing ? 13 : 3.7)) * (sleeping ? .08 : .6);
      ears.forEach((ear, i) => { ear.rotation.z = (i ? -1 : 1) * (.24 + Math.sin(n * 2.3 + i) * .06); });
      const blink = sleeping || cuddling || (n > 0 && n % 4.4 > 4.24);
      eyes.forEach(eye => { eye.scale.y = blink ? .095 : 1; });
      legs.forEach((leg, i) => { leg.rotation.x = animated && (walking || playing || stroll) ? Math.sin(time * 13 + i * Math.PI * .5) * .43 : 0; });
      bubbles.forEach((bubble, i) => {
        bubble.visible = active && action === 'bath';
        if (bubble.visible) bubble.position.set(Math.sin(i * 2 + n) * .91, .4 + (i * .19 + elapsed * .5) % 1.6, Math.cos(i * 3) * .5);
      });
      ball.position.z = playing && animated ? 1.25 + Math.sin(elapsed * 4) * .39 : 1.25;
    });
    return { status, action: name => { action = name; started = performance.now() / 1000; redraw(); } };
  }
  window.StarlightPetModel = { makeRoom };
})();
