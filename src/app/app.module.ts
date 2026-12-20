import { NgModule } from "@angular/core";
import { BrowserModule } from "@angular/platform-browser";
import { monitoramento, telemetria } from './service/telemetria';
import { provideHttpClient, withInterceptors, withInterceptorsFromDi, withXhr } from "@angular/common/http";
import { AppRoutingModule } from "./app-routing.module";
import { AuthModule } from "./service/auth/auth.module";
import { MessageModule } from "./shared/message/message.module";
import { SigninComponent } from "./pages/signin/signin.component";
import { AppComponent } from "./app.component";
import { CommonModule } from "@angular/common";
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { FormsModule, ReactiveFormsModule } from "@angular/forms";

@NgModule({ declarations: [
        AppComponent,
        SigninComponent
    ],
    bootstrap: [AppComponent], imports: [BrowserModule,
        CommonModule,
        BrowserAnimationsModule,
        AppRoutingModule,
        FormsModule,
        ReactiveFormsModule,
        MessageModule,
        AuthModule], providers: [...monitoramento, provideHttpClient(withXhr(), withInterceptors([telemetria]), withInterceptorsFromDi())] })
export class AppModule { }
