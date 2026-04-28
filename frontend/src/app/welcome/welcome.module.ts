import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { WelcomePageRoutingModule } from './welcome-routing.module';
import { WelcomePage } from './welcome.page';

@NgModule({
  declarations: [WelcomePage],
  imports: [
    CommonModule,
    IonicModule,
    WelcomePageRoutingModule,
  ],
})
export class WelcomePageModule {}
