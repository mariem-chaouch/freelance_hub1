import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { GigsPageRoutingModule } from './gigs-routing.module';
import { GigsPage } from './gigs.page';
import { AuthShellModule } from '../shared/auth-shell.module';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    GigsPageRoutingModule,
    AuthShellModule,
  ],
  declarations: [GigsPage],
})
export class GigsPageModule {}
