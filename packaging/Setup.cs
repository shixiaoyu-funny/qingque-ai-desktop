using System;
using System.Windows.Forms;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Text;
using System.Security.Cryptography;
namespace Qingque {
 static class Setup {
  const string title="青雀 · 再眯一刻";
  static void Link(string folder,string exe){
    dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
    string file=Path.Combine(folder,title+".lnk");
    if(File.Exists(file))file=Path.Combine(folder,title+" "+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".lnk");
    dynamic shortcut=shell.CreateShortcut(file);
    shortcut.TargetPath=exe;shortcut.WorkingDirectory=Path.GetDirectoryName(exe);shortcut.Save();
  }
  [STAThread]
  static int Main(string[] args){
   var test=args.Length==1 && args[0]=="--verify-only";
   try{
    var root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","Qingque");
    var target=Path.Combine(root,"v1-"+DateTime.Now.ToString("yyyyMMdd-HHmmss"));
    if(!test && MessageBox.Show("安装到当前用户的目录，并添加桌面及开始菜单快捷方式？\n\n"+target+"\n\n请先退出正在运行的青雀。旧版本和聊天数据会保留。",title,MessageBoxButtons.OKCancel,MessageBoxIcon.Question)!=DialogResult.OK)return 0;
    using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip")){
      using(var hash=SHA256.Create()){
       var actual=BitConverter.ToString(hash.ComputeHash(stream)).Replace("-","");
       if(actual!="__HASH__")throw new InvalidDataException("安装包校验失败");
      }
      stream.Position=0;
      using(var zip=new ZipArchive(stream,ZipArchiveMode.Read)){
       if(zip.GetEntry("Qingque.exe")==null||zip.GetEntry("resources/app.asar")==null)throw new InvalidDataException("缺少程序文件");
       if(test)return 0;
       if(Directory.Exists(target))throw new IOException("目标已存在");
       Directory.CreateDirectory(target);
       zip.ExtractToDirectory(target);
      }
    }
    string exe=Path.Combine(target,"Qingque.exe");
    Link(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),exe);
    Link(Environment.GetFolderPath(Environment.SpecialFolder.Programs),exe);
    MessageBox.Show("安装完成。双击桌面上的青雀启动。\n"+target,title);return 0;
   }catch(Exception e){if(!test)MessageBox.Show(e.Message,title);return 1;}
  }
 }
}
