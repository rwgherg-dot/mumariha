package ru.mumariha.lake;

import android.app.*;
import android.os.*;
import android.net.*;
import android.content.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

public final class Lake extends Activity {
    static final String ROOT="https://appassets.androidplatform.net/";
    static final ExecutorService queue=Executors.newSingleThreadExecutor();
    WebView view;
    Updates updates;
    SharedPreferences prefs;
    JSONObject session;
    String adminPath;
    ConnectivityManager network;
    ValueCallback<Uri[]> picker;
    volatile boolean closed;
    long last;
    final Handler timer=new Handler(Looper.getMainLooper());
    final Runnable retry=new Runnable(){
        public void run(){
            check(false);
            timer.postDelayed(this,300000);
        }
    };
    void collectOldFiles(){
        Set<String> keep=new HashSet<>();
        for(JSONObject v:new JSONObject[]{session,version("active"),version("previous")}){
            for(Iterator<String> it=v.keys();it.hasNext();)keep.add(v.optString(it.next()));
        }
        File[] list=updates.dir.listFiles();
        if(list!=null)for(File f:list)
            if(f.getName().matches(Updates.SHA)&&!keep.contains(f.getName()))f.delete();
    }
    final ConnectivityManager.NetworkCallback callback=new ConnectivityManager.NetworkCallback(){
        public void onAvailable(Network n){ runOnUiThread(()->check(true)); }
        public void onCapabilitiesChanged(Network n,NetworkCapabilities c){
            if(c.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED))runOnUiThread(()->check(false));
        }
    };
    JSONObject version(String key){
        try{
            JSONObject v=new JSONObject(prefs.getString(key,"{}"));
            if(updates.available(v))return v;
        }catch(Exception ignored){}
        return updates.base;
    }
    void check(boolean force){
        if(closed||prefs.getBoolean("hold",false))return;
        long now=SystemClock.elapsedRealtime();
        if(!force&&last!=0&&now-last<60000)return;
        last=now;
        queue.execute(()->{
            if(closed)return;
            try{
                JSONObject current=version("active"), next=updates.check(current);
                if(next==null)return;
                boolean changed;
                JSONObject old=new JSONObject(current.toString());
                old.remove("revision");
                JSONObject fresh=new JSONObject(next.toString());
                fresh.remove("revision");
                changed=old.length()!=fresh.length();
                for(Iterator<String> it=old.keys();it.hasNext();){
                    String path=it.next();
                    if(!old.optString(path).equals(fresh.optString(path)))changed=true;
                }
                synchronized(queue){
                    if(closed||prefs.getBoolean("hold",false))return;
                    SharedPreferences.Editor edit=prefs.edit().putString("active",next.toString());
                    if(changed)edit.putString("previous",current.toString());
                    if(!edit.commit()||!changed)return;
                }
                runOnUiThread(()->{
                    if(!closed)Toast.makeText(this,"Игра обновлена. Новая версия откроется при следующем запуске.",Toast.LENGTH_LONG).show();
                });
            }catch(Exception error){
                android.util.Log.w("Lake","Update deferred",error);
                runOnUiThread(()->{if(!closed)last=0;});
            }
        });
    }
    WebResourceResponse local(Uri uri){
        try{
            String p=uri.getPath().substring(1);
            if(!"appassets.androidplatform.net".equals(uri.getAuthority())||!"https".equals(uri.getScheme())||p.contains(".."))throw new IOException();
            // Only the non-exported game activity in the licensed variant uses
            // the existing offline admin route and its separate journal.
            if(adminPath!=null&&p.startsWith(adminPath)){
                p=p.substring(adminPath.length());
                if(p.equals("access.json")){
                    byte[] body="{\"role\":\"admin\"}".getBytes("UTF-8");
                    return new WebResourceResponse("application/json","UTF-8",200,"OK",
                        Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(body));
                }
            }
            InputStream data;
            if(p.equals("start.html")||p.equals("journal.js"))data=getAssets().open(p);
            else{
                String h=session.getString(p);
                if(!Updates.game(p))throw new IOException();
                data=updates.bundled(p,h)?getAssets().open("web/"+p):new FileInputStream(new File(updates.dir,h));
            }
            String ext=p.substring(p.lastIndexOf('.')+1);
            String mime=MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
            if(ext.equals("js"))mime="application/javascript";
            if(ext.equals("css"))mime="text/css";
            if(ext.equals("html"))mime="text/html";
            if(ext.equals("svg"))mime="image/svg+xml";
            return new WebResourceResponse(mime==null?"application/octet-stream":mime,null,200,"OK",
                Collections.singletonMap("Cache-Control","no-store"),data);
        }catch(Exception e){return new WebResourceResponse("text/plain",null,404,"Missing",null,null);}
    }
    void menu(){
        boolean hold=prefs.getBoolean("hold",false);
        String[] actions={"Продолжить","Перезапустить с последним обновлением","Копия прогресса",hold?"Включить обновления":"Вернуться к предыдущей версии и приостановить обновления","Закрыть"};
        if(getPackageName().equals("ru.mumariha.player")){
            actions=Arrays.copyOf(actions,6);
            actions[5]="ID и смена кода";
            if(adminPath!=null)actions[2]="Копия дневника игрока";
        }
        new AlertDialog.Builder(this).setItems(actions,(d,i)->{
            if(i==1)recreate();
            if(i==2)view.loadUrl(ROOT+(adminPath==null?"":adminPath)+"start.html");
            if(i==3){
                synchronized(queue){
                    SharedPreferences.Editor edit=prefs.edit().putBoolean("hold",!hold);
                    if(!hold)edit.putString("active",version("previous").toString());
                    edit.commit();
                }
                recreate();
            }
            if(i==4)finish();
            if(i==5){
                startActivity(new Intent().setClassName(this,"ru.mumariha.lake.Panel").putExtra("change",true));
                finish();
            }
        }).show();
    }
    public void onBackPressed(){menu();}
    public void onCreate(Bundle b){
        super.onCreate(b);
        prefs=getSharedPreferences("releases",MODE_PRIVATE);
        try{updates=new Updates(getDir("blobs",0),Updates.json(getAssets().open("base.json")));}
        catch(Exception e){throw new IllegalStateException(e);}
        session=version("active");
        if(getPackageName().equals("ru.mumariha.player")&&getIntent().getBooleanExtra("verifiedAdmin",false))
            adminPath="offline/play/"+session.optString("revision")+"/";
        queue.execute(this::collectOldFiles);
        view=new WebView(this);
        setContentView(view);
        WebSettings s=view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        view.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                return !r.getUrl().toString().startsWith(ROOT);
            }
            public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){return local(r.getUrl());}
        });
        view.setWebChromeClient(new WebChromeClient(){
            public boolean onJsConfirm(WebView v,String url,String msg,JsResult result){
                new AlertDialog.Builder(Lake.this).setMessage(msg).setPositiveButton("Да",(d,i)->result.confirm()).setNegativeButton("Отмена",(d,i)->result.cancel()).setOnCancelListener(d->result.cancel()).show();
                return true;
            }
            public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> result,FileChooserParams params){
                if(!(ROOT+"start.html").equals(v.getUrl()))return false;
                picker=result;
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),10);
                return true;
            }
        });
        if(adminPath!=null)view.loadUrl(ROOT+adminPath+"index.html");
        else view.loadUrl(ROOT+(prefs.getBoolean("started",false)?"index.html":"start.html"));
        prefs.edit().putBoolean("started",true).apply();
        network=getSystemService(ConnectivityManager.class);
        network.registerDefaultNetworkCallback(callback);
    }
    protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==10&&picker!=null){
            Uri u=result==RESULT_OK&&data!=null?data.getData():null;
            picker.onReceiveValue(u!=null&&"content".equals(u.getScheme())?new Uri[]{u}:null);
            picker=null;
        }
    }
    public void onResume(){super.onResume();view.onResume();retry.run();}
    public void onPause(){timer.removeCallbacks(retry);view.onPause();super.onPause();}
    public void onDestroy(){
        closed=true;
        network.unregisterNetworkCallback(callback);
        view.destroy();
        super.onDestroy();
    }
}
