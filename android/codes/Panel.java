package ru.mumariha.lake;
import android.app.Activity;
import android.content.*;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.util.*;

public class Panel extends Activity {
    static byte[] read(Activity a,String name)throws IOException{
        try(InputStream in=a.getAssets().open(name);ByteArrayOutputStream out=new ByteArrayOutputStream()){
            int b;
            while((b=in.read())!=-1)out.write(b);
            return out.toByteArray();
        }
    }
    static TextView label(LinearLayout box,String text,int size){
        TextView t=new TextView(box.getContext());
        t.setText(text);
        t.setTextSize(size);
        t.setTextColor(0xffe1f4ff);
        t.setPadding(0,24,0,24);
        t.setTextIsSelectable(true);
        box.addView(t);
        return t;
    }
    static void button(LinearLayout box,String title,View.OnClickListener cb){
        Button b=new Button(box.getContext());
        b.setText(title);
        b.setAllCaps(false);
        b.setOnClickListener(cb);
        box.addView(b);
    }
    static void share(LinearLayout box,TextView source){
        Activity a=(Activity)box.getContext();
        button(box,"Скопировать",v->{
            a.getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Код",source.getText()));
            Toast.makeText(a,"Код скопирован",Toast.LENGTH_SHORT).show();
        });
        button(box,"Отправить…",v->a.startActivity(Intent.createChooser(
            new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,source.getText().toString()),"Отправить код")));
    }
    protected void onCreate(android.os.Bundle state){
        super.onCreate(state);
        boolean issuer=getPackageName().equals("ru.mumariha.codes");
        SharedPreferences prefs=getSharedPreferences("activation",MODE_PRIVATE);
        ScrollView scroll=new ScrollView(this);
        LinearLayout box=new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        int pad=(int)(24*getResources().getDisplayMetrics().density);
        box.setPadding(pad,pad,pad,pad);
        scroll.setBackgroundColor(0xff0d2435);
        scroll.addView(box);
        setContentView(scroll);
        label(box,issuer?"Мумариха  /  Коды":"Мумариха  /  Игрок",26);
        try{
            byte[] key=read(this,issuer?"issuer.der":"verify.der");
            String androidId=issuer?null:android.provider.Settings.Secure.getString(
                getContentResolver(),android.provider.Settings.Secure.ANDROID_ID);
            if(!issuer&&(androidId==null||androidId.trim().isEmpty())){
                label(box,"Android не предоставил ID. Перезапусти телефон.",16);
                return;
            }
            final String device=issuer?"":Codes.deviceId(androidId);
            if(!issuer){
                String old=prefs.getString("id","");
                if(!old.isEmpty()&&Codes.valid(key,old,prefs.getString("code",""))){play();return;}
                if(Codes.valid(key,device,prefs.getString("code",""))){play();return;}
                label(box,"Отправь свой ID организатору бета-теста. Вставь полученный код ниже. Доступ бессрочный.",17);
                share(box,label(box,device.replaceAll("(.{4})(?!$)","$1-"),23));
            }
            EditText input=new EditText(this);
            input.setHint(issuer?"ID игрока":"Код активации");
            input.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
            box.addView(input);
            LinearLayout result=new LinearLayout(this);
            result.setOrientation(LinearLayout.VERTICAL);
            button(box,issuer?"Выдать код":"Играть",v->{
                result.removeAllViews();
                String value=input.getText().toString().trim();
                try{
                    if(issuer){
                        String code=Codes.issue(key,value);
                        label(result,"Код для "+Codes.normalize(value),16);
                        share(result,label(result,code,15));
                        scroll.post(()->scroll.fullScroll(View.FOCUS_DOWN));
                    }else if(Codes.valid(key,device,value)){
                        if(prefs.edit().putString("code",value).commit())play();
                        else label(result,"Не удалось сохранить код",16);
                    }else label(result,"Код не подходит. Проверь устройство и скопируй код целиком.",16);
                }catch(Exception e){label(result,"Вставь код устройства из 16 символов.",16);}
            });
            box.addView(result);
        }catch(IOException e){label(box,"Ошибка сборки приложения",16);}
    }
    void play(){
        startActivity(new Intent().setClassName(this,"ru.mumariha.lake.Lake"));
        finish();
    }
}
