import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { FormsModule } from '@angular/forms';
import { HomePage } from './home.page';
import { HomePageRoutingModule } from './home-routing.module';
import { AuthShellModule } from '../shared/auth-shell.module';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,        // ← ESSENTIEL : importe tous les composants Ionic
    HomePageRoutingModule,
    AuthShellModule,
  ],
  declarations: [HomePage]  // ← Déclare votre page
})
export class HomePageModule {}  // ← C'est un module, PAS un composant
