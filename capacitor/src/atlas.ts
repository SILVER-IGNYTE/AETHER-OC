import * as T from "three";

// The RGB layers share a texel grid. The normal map is differentiated from the painted relief.
export function atlas(
  size: number,
  anisotropy: number,
  pattern: any[][] = [],
  character = false,
) {
  const sheet = () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(size / 1024, size / 1024);
    return ctx;
  };
  const paint = sheet(),
    light = sheet(),
    normal = sheet();
  paint.fillStyle = "#909090";
  paint.fillRect(0, 0, 1024, 1024);
  light.fillStyle = "#000";
  light.fillRect(0, 0, 1024, 1024);
  if (character || size === 1024) {
    // Top tiles: satin strands and woven fabric. Bottom: iris and alloy.
    for (let i = 0; i < 512; i += 3) {
      paint.strokeStyle = i % 2 ? "#b1b1b1" : "#797979";
      paint.beginPath();
      paint.moveTo(i, 0);
      paint.bezierCurveTo(i + 24, 130, i - 31, 300, i, 512);
      paint.stroke();
      paint.fillStyle = i % 2 ? "#bbb" : "#656565";
      paint.fillRect(512, i, 512, 1);
      paint.fillStyle = "#aaaaaa";
      paint.fillRect(512 + i, 0, 1, 512);
    }
    for (let i = 0; i < 512; i += 8) {
      paint.fillStyle = "#777";
      paint.fillRect(512, i + 512, 512, 2);
    }
    for (let i = 0; i < 1024; i++) {
      paint.fillStyle =
        "rgba(255,255,255," + (0.08 + 0.11 * Math.sin(i * 97) ** 2) + ")";
      paint.fillRect(512, 512 + i / 2, 512, 0.5);
      paint.fillStyle = i % 3 ? "#949494" : "#737373";
      paint.fillRect(512 + i / 2, 0, 0.5, 512);
    }
    const iris = paint.createRadialGradient(256, 768, 35, 256, 768, 239);
    iris.addColorStop(0, "#181818");
    iris.addColorStop(0.47, "#ddd");
    iris.addColorStop(1, "#454545");
    paint.fillStyle = iris;
    paint.fillRect(0, 512, 512, 512);
    for (const [x, y, r] of [
      [155, 678, 74],
      [346, 824, 34],
      [261, 929, 18],
    ]) {
      light.fillStyle = "white";
      light.beginPath();
      light.arc(x, y, r, 0, Math.PI * 2);
      light.fill();
    }
    light.strokeStyle = "#bbb";
    light.lineWidth = 6;
    for (let i = 0; i < 8; i++) {
      light.beginPath();
      light.moveTo(i * 64, 164);
      light.lineTo(i * 64 + 30, 143 + (i % 3) * 8);
      light.lineTo(i * 64 + 59, 162);
      light.stroke();
    }
  } else {
    for (let y = 0; y < 1024; y += 128)
      for (let x = 0; x < 1024; x += 256) {
        paint.fillStyle = "#454545";
        paint.fillRect(x, y, 256, 128);
        paint.fillStyle = "#a8a8a8";
        paint.fillRect(x + 3, y + 3, 249, 121);
        paint.fillStyle = "#686868";
        paint.fillRect(x + 12, y + 16, 224, 4);
        for (let i = 0; i < 9; i++)
          paint.fillRect(x + 166 + i * 7, y + 79, 4, 28);
        light.fillStyle = (x + y) % 384 ? "#229fc0" : "#fc4385";
        light.fillRect(x + 14, y + 89, 64, 5);
      }
  }
  for (let i = 0; i < 8; i++) {
    const x = character || size === 1024 ? 520 + i * 60 : i * 128,
      y = character || size === 1024 ? 512 : 0;
    light.strokeStyle = "#73dbff";
    light.lineWidth = 2;
    light.beginPath();
    light.moveTo(x, y);
    light.lineTo(x, 760);
    light.lineTo(x + 26, 786);
    light.lineTo(x + 26, 1024);
    light.stroke();
  }
  for (const [key, x, y, w, h, g] of pattern)
    if (key === "paint") {
      const gray = Math.min(255, Math.max(0, g));
      paint.fillStyle = "rgb(" + gray + "," + gray + "," + gray + ")";
      paint.fillRect(x, y, w, h);
    }
  const pixels = paint.getImageData(0, 0, size, size).data;
  const image = normal.createImageData(size, size);
  for (let i = 0; i < pixels.length; i += 4) {
    image.data[i] =
      128 + ((pixels[i - 4] ?? 128) - (pixels[i + 4] ?? 128)) * 0.36;
    image.data[i + 1] =
      128 +
      ((pixels[i + 4 * size] ?? 128) - (pixels[i - 4 * size] ?? 128)) * 0.36;
    image.data[i + 2] = 255;
    image.data[i + 3] = 255;
  }
  normal.putImageData(image, 0, 0);
  const texture = (ctx: CanvasRenderingContext2D) => {
    const tex = new T.CanvasTexture(ctx.canvas);
    tex.flipY = false;
    tex.anisotropy = anisotropy;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    return tex;
  };
  return [texture(paint), texture(normal), texture(light)];
}
