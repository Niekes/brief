export function readImage(file: File, onLoad: (dataUrl: string) => void): void {
  const reader = new FileReader();
  // readAsDataURL always yields a string on load.
  reader.onload = () => onLoad(reader.result as string);
  reader.readAsDataURL(file);
}
