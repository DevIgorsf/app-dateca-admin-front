import { toSignal } from '@angular/core/rxjs-interop';
import { UserService } from 'src/app/service/auth/user.service';
import { Component, inject, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { SidebarButtonService } from 'src/app/service/sidebar-button/sidebar-button.service';

@Component({
    selector: 'app-sidebar',
    templateUrl: './sidebar.component.html',
    styleUrls: ['./sidebar.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class SidebarComponent implements OnInit {
  readonly usuario = toSignal(inject(UserService).retornaUsuario());
  sidebarExpanded: boolean = true;

  constructor(private sidebarService: SidebarButtonService) {}

  ngOnInit(): void {
    this.sidebarService.sidebarExpanded$.subscribe(expanded => {
      this.sidebarExpanded = expanded;
    });
  }

}
