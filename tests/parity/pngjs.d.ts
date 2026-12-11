declare module 'pngjs' {
  type PixelData = {
    width: number;
    height: number;
    data: Buffer;
  };

  export class PNG implements PixelData {
    width: number;
    height: number;
    data: Buffer;
    constructor(options: { width: number; height: number });
    static sync: {
      read(data: Buffer): PixelData;
      write(image: PixelData): Buffer;
    };
  }
}
