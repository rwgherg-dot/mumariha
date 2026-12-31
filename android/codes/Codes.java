package ru.mumariha.lake;
import java.security.*;
import java.security.spec.*;
import java.util.Base64;
import java.nio.charset.StandardCharsets;

final class Codes {
    static String deviceId(String androidId){
        if(androidId==null||androidId.trim().isEmpty())throw new IllegalArgumentException();
        try{
            byte[] digest=MessageDigest.getInstance("SHA-256").digest(
                ("mumariha/lake/id/v1/"+androidId).getBytes(StandardCharsets.UTF_8));
            StringBuilder id=new StringBuilder();
            for(int i=0;i<8;i++)id.append(String.format(java.util.Locale.ROOT,"%02X",digest[i]&255));
            return id.toString();
        }catch(NoSuchAlgorithmException e){throw new IllegalStateException(e);}
    }
    static String normalize(String s){
        return s.replaceAll("[\\s-]","").toUpperCase(java.util.Locale.ROOT);
    }
    static byte[] message(String device,boolean admin){
        String id=normalize(device);
        if(!id.matches("[0-9A-F]{16}"))throw new IllegalArgumentException();
        return ((admin?"lake/admin/v1/":"lake/player/v1/")+id).getBytes(StandardCharsets.UTF_8);
    }
    static String issue(byte[] key,String device)throws Exception{
        return issue(key,device,false);
    }
    static String issue(byte[] key,String device,boolean admin)throws Exception{
        Signature sig=Signature.getInstance("SHA256withECDSA");
        sig.initSign(KeyFactory.getInstance("EC").generatePrivate(new PKCS8EncodedKeySpec(key)));
        sig.update(message(device,admin));
        return (admin?"A1.":"L1.")+Base64.getUrlEncoder().withoutPadding().encodeToString(sig.sign());
    }
    static boolean valid(byte[] key,String device,String code){
        return valid(key,device,code,false);
    }
    static boolean valid(byte[] key,String device,String code,boolean admin){
        try{
            if(!code.startsWith(admin?"A1.":"L1.")||code.length()>120)return false;
            Signature sig=Signature.getInstance("SHA256withECDSA");
            sig.initVerify(KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(key)));
            sig.update(message(device,admin));
            return sig.verify(Base64.getUrlDecoder().decode(code.substring(3)));
        }catch(Exception e){return false;}
    }
}
