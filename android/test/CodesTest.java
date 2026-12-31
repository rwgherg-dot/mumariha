package ru.mumariha.lake;
import java.nio.file.*;
public class CodesTest {
    public static void main(String[] args)throws Exception{
        byte[] secret=Files.readAllBytes(Paths.get(args[0]));
        byte[] verifier=Files.readAllBytes(Paths.get(args[1]));
        String phone=Codes.deviceId("ab1234");
        String permanent=Codes.issue(secret,phone);
        assert Codes.valid(verifier,Codes.deviceId("ab1234"),permanent);
        assert !Codes.valid(verifier,Codes.deviceId("ab1235"),permanent);
        String id="ABCD1234567890EF";
        String token=Codes.issue(secret,"abcd-1234-5678-90ef");
        assert Codes.valid(verifier,id,token);
        assert !Codes.valid(verifier,"1234567890abcdef",token);
        assert !Codes.valid(verifier,id,token.substring(0,70));
        assert !Codes.valid(verifier,id,"");
        System.out.println("Activation tests passed");
    }
}
