package ru.mumariha.lake;

import java.io.*;
import java.net.*;
import java.security.*;
import java.util.*;
import org.json.*;

final class Updates {
    static final String SITE="https://rwgherg-dot.github.io/mumariha/";
    static final String REPO="rwgherg-dot/mumariha";
    static final String SHA="[0-9a-f]{40}";
    final File dir;
    final JSONObject base;

    Updates(File dir, JSONObject base) { this.dir=dir; this.base=base; }

    static boolean game(String p) {
        return !p.contains("..") && p.matches("index[.]html|03-game[.]js|bay[.]svg|[A-Za-z0-9_-]+[.]css|offline/access[.]js|assets/[A-Za-z0-9_./-]+|js/[A-Za-z0-9_./-]+[.]js");
    }

    static InputStream get(String url) throws IOException {
        HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
        c.setConnectTimeout(10000);
        c.setReadTimeout(25000);
        c.setUseCaches(false);
        c.setInstanceFollowRedirects(false);
        c.setRequestProperty("User-Agent","MumarihaLake/1");
        if(c.getResponseCode()!=200){ c.disconnect(); throw new IOException(url); }
        return c.getInputStream();
    }

    static JSONObject json(InputStream stream) throws Exception {
        try(InputStream in=stream; ByteArrayOutputStream out=new ByteArrayOutputStream()){
            copy(in,out,4000000);
            return new JSONObject(out.toString("UTF-8"));
        }
    }

    static long copy(InputStream in,OutputStream out,long limit) throws IOException {
        byte[] buf=new byte[32768];
        long n=0;
        for(int r;(r=in.read(buf))!=-1;){
            n+=r;
            if(n>limit)throw new IOException("Oversize");
            out.write(buf,0,r);
        }
        return n;
    }

    static void verify(InputStream source,File tmp,long size,String sha) throws Exception {
        MessageDigest md=MessageDigest.getInstance("SHA-1");
        md.update(("blob "+size+"\0").getBytes("UTF-8"));
        try(InputStream in=source; FileOutputStream file=new FileOutputStream(tmp);
            DigestOutputStream out=new DigestOutputStream(file,md)){
            if(copy(in,out,size)!=size)throw new IOException("Short download");
            file.getFD().sync();
        }
        String actual=String.format(Locale.ROOT,"%040x",new java.math.BigInteger(1,md.digest()));
        if(!actual.equals(sha))throw new IOException("Git blob mismatch");
    }

    boolean bundled(String path,String hash){return hash.equals(base.optString(path));}

    boolean available(JSONObject version){
        for(Iterator<String> it=version.keys();it.hasNext();){
            String p=it.next(), h=version.optString(p);
            if(!p.equals("revision")&&!bundled(p,h)&&!new File(dir,h).isFile())return false;
        }
        return version.has("index.html") && version.has("03-game.js");
    }

    JSONObject check(JSONObject installed) throws Exception {
        String rev=json(get(SITE+"offline/release.json")).getString("revision");
        if(!rev.matches(SHA))throw new IOException("Revision");
        if(rev.equals(installed.optString("revision"))&&available(installed))return null;
        JSONObject tree=json(get("https://api.github.com/repos/"+REPO+"/git/trees/"+rev+"?recursive=1"));
        if(tree.getBoolean("truncated"))throw new IOException("Incomplete tree");
        JSONArray files=tree.getJSONArray("tree");
        JSONObject next=new JSONObject().put("revision",rev);
        for(int i=0;i<files.length();i++){
            JSONObject f=files.getJSONObject(i);
            String p=f.getString("path");
            if(!"blob".equals(f.getString("type"))||!game(p))continue;
            String h=f.getString("sha");
            if(!h.matches(SHA))throw new IOException("Blob");
            next.put(p,h);
            File dest=new File(dir,h);
            if(bundled(p,h)||dest.isFile())continue;
            File tmp=new File(dir,"pending");
            verify(get("https://raw.githubusercontent.com/"+REPO+"/"+rev+"/"+p),tmp,f.getLong("size"),h);
            if(!tmp.renameTo(dest))throw new IOException("Storage");
        }
        for(String p:new String[]{"js/06-fishing.js","assets/vendor/three.module.min.js","assets/models/pike.glb"})
            if(!next.has(p))throw new IOException(p);
        if(!available(next))throw new IOException("Missing files");
        return next;
    }
}
