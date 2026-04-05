import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { FreelancerProfilePageRoutingModule } from './freelancer-profile-routing.module';
import { FreelancerProfilePage } from './freelancer-profile.page';
import { AuthShellModule } from '../shared/auth-shell.module';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    FreelancerProfilePageRoutingModule,
    AuthShellModule,
  ],
  declarations: [FreelancerProfilePage]  // C'est ici qu'on déclare le composant
})
export class FreelancerProfilePageModule {}
