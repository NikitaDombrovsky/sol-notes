package app.sol.notes;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.view.WindowInsets;

public class MainActivity extends Activity {
    private ValueCallback<Uri[]> files;
    private static final String ORIGIN = "https://sol.invalid/";
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        WebView view = new WebView(this);
        setContentView(view);
        view.setOnApplyWindowInsetsListener((v,i)->{
            v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),
                         i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
            return i.consumeSystemWindowInsets();
        });
        view.getSettings().setJavaScriptEnabled(true);
        view.getSettings().setDomStorageEnabled(true);
        view.getSettings().setAllowFileAccess(false);
        view.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView web,WebResourceRequest req) {
                Uri uri=req.getUrl();
                if(!"sol.invalid".equals(uri.getHost())) return null;
                String name=uri.getPath();
                if("/".equals(name)) name="/index.html";
                if(!"/index.html".equals(name))return new WebResourceResponse("text/plain","utf-8",null);
                try{return new WebResourceResponse("text/html","utf-8",getAssets().open("index.html"));}
                catch(java.io.IOException e){throw new IllegalStateException(e);}
            }
            @Override public boolean shouldOverrideUrlLoading(WebView web,WebResourceRequest req) {
                return !req.getUrl().toString().startsWith(ORIGIN);
            }
        });
        view.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView web,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(files!=null)files.onReceiveValue(null);
                files=callback;
                try{startActivityForResult(params.createIntent(),1);return true;}
                catch(android.content.ActivityNotFoundException e){files=null;return false;}
            }
        });
        view.loadUrl(ORIGIN);
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==1 && files!=null){files.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));files=null;}
    }
}
