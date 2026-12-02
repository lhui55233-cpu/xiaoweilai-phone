/* ── RoundedBoxGeometry（r128 官方 examples/jsm/geometries/RoundedBoxGeometry.js
 * 改写成经典脚本：只用 THREE 全局引用，挂到 THREE.RoundedBoxGeometry 上。
 * 来源：three.js r128，MIT License（mrdoob/three.js）。
 * 自测不过时删掉本文件、箱体改 BoxGeometry，不要在它上面卡住。 ── */
(function () {
  'use strict';
  if (!window.THREE) return;
  var BoxGeometry = THREE.BoxGeometry;
  var Vector3 = THREE.Vector3;

  var tempNormal = new Vector3();

  function getUv(faceDirVector, normal, uvAxis, projectionAxis, radius, sideLength) {
    var totArcLength = (2 * Math.PI * radius) / 4;

    // length of the planes between the arcs on each axis
    var centerLength = Math.max(sideLength - 2 * radius, 0);
    var halfArc = Math.PI / 4;

    // Get the vector projected onto the Y plane
    tempNormal.copy(normal);
    tempNormal[projectionAxis] = 0;
    tempNormal.normalize();

    // total amount of UV space alloted to a single arc
    var arcUvRatio = (0.5 * totArcLength) / (totArcLength + centerLength);

    // the distance along one arc the point is at
    var arcAngleRatio = 1.0 - tempNormal.angleTo(faceDirVector) / halfArc;

    if (Math.sign(tempNormal[uvAxis]) === 1) {
      return arcAngleRatio * arcUvRatio;
    } else {
      // total amount of UV space alloted to the plane between the arcs
      var lenUv = centerLength / (totArcLength + centerLength);
      return lenUv + arcUvRatio + arcUvRatio * (1.0 - arcAngleRatio);
    }
  }

  /* r128 的 BoxGeometry 已是 ES6 class，不能再 BoxGeometry.call(this)——
   * 那样抛 "Class constructor cannot be invoked without 'new"，门会静默回退
   * 成普通 BoxGeometry。所以这里用真 class 继承（仍是经典脚本，无模块）。 */
  class RoundedBoxGeometry extends BoxGeometry {
    constructor(width, height, depth, segments, radius) {
    width = (width === undefined) ? 1 : width;
    height = (height === undefined) ? 1 : height;
    depth = (depth === undefined) ? 1 : depth;
    segments = (segments === undefined) ? 2 : segments;
    radius = (radius === undefined) ? 0.1 : radius;

    // ensure segments is odd so we have a plane connecting the rounded corners
    segments = segments * 2 + 1;

    // ensure radius isn't bigger than shortest side
    radius = Math.min(width / 2, height / 2, depth / 2, radius);

    super(1, 1, 1, segments, segments, segments);

    // if we just have one segment we're the same as a regular box
    if (segments === 1) return;

    var geometry2 = this.toNonIndexed();

    this.index = null;
    this.attributes.position = geometry2.attributes.position;
    this.attributes.normal = geometry2.attributes.normal;
    this.attributes.uv = geometry2.attributes.uv;

    var position = new Vector3();
    var normal = new Vector3();

    var box = new Vector3(width, height, depth).divideScalar(2).subScalar(radius);

    var positions = this.attributes.position.array;
    var normals = this.attributes.normal.array;
    var uvs = this.attributes.uv.array;

    var faceTris = positions.length / 6;
    var faceDirVector = new Vector3();
    var halfSegmentSize = 0.5 / segments;

    for (var i = 0, j = 0; i < positions.length; i += 3, j += 2) {
      position.fromArray(positions, i);
      normal.copy(position);
      normal.x -= Math.sign(normal.x) * halfSegmentSize;
      normal.y -= Math.sign(normal.y) * halfSegmentSize;
      normal.z -= Math.sign(normal.z) * halfSegmentSize;
      normal.normalize();

      positions[i + 0] = box.x * Math.sign(position.x) + normal.x * radius;
      positions[i + 1] = box.y * Math.sign(position.y) + normal.y * radius;
      positions[i + 2] = box.z * Math.sign(position.z) + normal.z * radius;

      normals[i + 0] = normal.x;
      normals[i + 1] = normal.y;
      normals[i + 2] = normal.z;

      var side = Math.floor(i / faceTris);

      switch (side) {
        case 0: // right
          // generate UVs along Z then Y
          faceDirVector.set(1, 0, 0);
          uvs[j + 0] = getUv(faceDirVector, normal, 'z', 'y', radius, depth);
          uvs[j + 1] = 1.0 - getUv(faceDirVector, normal, 'y', 'z', radius, height);
          break;

        case 1: // left
          // generate UVs along Z then Y
          faceDirVector.set(-1, 0, 0);
          uvs[j + 0] = 1.0 - getUv(faceDirVector, normal, 'z', 'y', radius, depth);
          uvs[j + 1] = 1.0 - getUv(faceDirVector, normal, 'y', 'z', radius, height);
          break;

        case 2: // top
          // generate UVs along X then Z
          faceDirVector.set(0, 1, 0);
          uvs[j + 0] = 1.0 - getUv(faceDirVector, normal, 'x', 'z', radius, width);
          uvs[j + 1] = getUv(faceDirVector, normal, 'z', 'x', radius, depth);
          break;

        case 3: // bottom
          // generate UVs along X then Z
          faceDirVector.set(0, -1, 0);
          uvs[j + 0] = 1.0 - getUv(faceDirVector, normal, 'x', 'z', radius, width);
          uvs[j + 1] = 1.0 - getUv(faceDirVector, normal, 'z', 'x', radius, depth);
          break;

        case 4: // front
          // generate UVs along X then Y
          faceDirVector.set(0, 0, 1);
          uvs[j + 0] = 1.0 - getUv(faceDirVector, normal, 'x', 'y', radius, width);
          uvs[j + 1] = 1.0 - getUv(faceDirVector, normal, 'y', 'x', radius, height);
          break;

        case 5: // back
          // generate UVs along X then Y
          faceDirVector.set(0, 0, -1);
          uvs[j + 0] = getUv(faceDirVector, normal, 'x', 'y', radius, width);
          uvs[j + 1] = 1.0 - getUv(faceDirVector, normal, 'y', 'x', radius, height);
          break;
      }
    }
  }
  }

  THREE.RoundedBoxGeometry = RoundedBoxGeometry;
})();
