import { contextBridge, ipcRenderer } from "electron";
contextBridge.exposeInMainWorld("qq", {
  call: (event: string, ...args: unknown[]) =>
    ipcRenderer.invoke("cmd", event, ...args),
  on: (fn: Function) => {
    const cb = (_: unknown, ...args: any[]) => fn(...args);
    ipcRenderer.on("update", cb);
    return () => {
      ipcRenderer.off("update", cb);
    };
  },
});
