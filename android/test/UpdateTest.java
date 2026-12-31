package ru.mumariha.lake;
import java.io.*;
import java.net.*;
import java.nio.file.*;
import org.json.*;
public class UpdateTest {
    static int mode,requests;
    static String revision="0000000000000000000000000000000000000001";
    public static void main(String[] args)throws Exception{
        JSONObject base=Updates.json(new FileInputStream(args[0]));
        JSONObject tree=Updates.json(new FileInputStream(args[1]));
        File dir=Files.createTempDirectory("lake").toFile();
        Updates u=new Updates(dir,base);
        URL.setURLStreamHandlerFactory(protocol->new URLStreamHandler(){
            protected URLConnection openConnection(URL url){
                return new HttpURLConnection(url){
                    public void disconnect(){}
                    public boolean usingProxy(){return false;}
                    public void connect(){}
                    public int getResponseCode(){return 200;}
                    public InputStream getInputStream()throws IOException{
                        if(url.getHost().endsWith("github.io"))
                            return new ByteArrayInputStream(("{\"revision\":\""+revision+"\"}").getBytes());
                        if(url.getHost().equals("api.github.com"))return new ByteArrayInputStream(tree.toString().getBytes());
                        requests++;
                        if(mode==0)throw new IOException("offline");
                        byte[] bytes=Files.readAllBytes(Paths.get("03-game.js"));
                        if(mode==1)bytes[0]++;
                        return new ByteArrayInputStream(bytes);
                    }
                };
            }
        });
        assert u.available(base);
        assert u.check(base).length()==base.length()&&requests==0;
        JSONObject older=new JSONObject(base.toString()).put("03-game.js","old");
        u=new Updates(dir,older);
        for(mode=0;mode<2;mode++){
            try{u.check(older);throw new AssertionError();}catch(IOException expected){}
            assert u.available(older);
        }
        JSONObject next=u.check(older);
        assert u.available(next)&&requests==3;
        assert u.check(next)==null&&requests==3;
        assert !Updates.game("../bad.js");
        System.out.println("OK: inventory, interrupted, corrupted, resumed, unchanged");
    }
}
