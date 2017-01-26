angular.module('traipse.services', [])

.factory('TraipseData', function($localStorage, $http, $q, Constants, ImgCache) {

  return {
    all: function() {
      if ($localStorage.traipseData){
        return $localStorage.traipseData;
      }
      else {
        var traipseData = {
          tours: [],
          locations: [],
          hints: [],
          challenges: [],
          areas: []
        };
        return traipseData;
      }
    },
    refresh: function(lat, lng) {
      var deferred = $q.defer();
      console.log('getting traipse data');

      $http.get(Constants.serverUrl + 'api/v1/methods/blob', {params:{lat: lat, lng: lng}}).
      success(function(data, status, headers, config) {
        console.log('received traipse data');
        $localStorage.traipseData = data.traipseData;
        $localStorage.locationIdMap = {};

        angular.forEach($localStorage.traipseData.locations, function(value, key) {
          $localStorage.traipseData.locations[key].coords = { 
            latitude: value.lat,
            longitude: value.lng
          }

          // also create a locations map based on ID
          $localStorage.locationIdMap[value.id] = $localStorage.traipseData.locations[key];
        });

        ImgCache.$promise.then(function() {
          angular.forEach($localStorage.traipseData.tours, function(value, key) {
            if(value.image && value.image != "img/original/missing.png"){
              ImgCache.isCached(value.image, function(src,is_cached) {
                if(!is_cached) {
                    ImgCache.cacheFile(value.image);
                    console.log('cached image: ' + value.image);
                    $localStorage.traipseData.tours[key].imageCached = true;
                }
              });
            }
          });
        });
        
        // sort locations by position
        $localStorage.traipseData.locations = _.sortBy(data.traipseData.locations, 'position');
        
        deferred.resolve($localStorage.traipseData);
      }).
      error(function(data, status, headers, config) {
        console.log('error getting traipse data');
        deferred.reject(data);
      });

      return deferred.promise;
    },
    cacheTourLocations: function(tourId) {
      tourId = parseInt(tourId); //????
      ImgCache.$promise.then(function() {
        angular.forEach($localStorage.traipseData.locations, function(value, key) {
          if(value.tours.indexOf(tourId) == -1) {
            // skip this one, not on the requested tour
            return;
          }

          if(value.image && value.image != "img/original/missing.png") {
            ImgCache.isCached(value.image, function(src,is_cached) {
              if(!is_cached) {
                ImgCache.cacheFile(value.image);
                console.log('cached image: ' + value.image);
                $localStorage.traipseData.locations[key].imageCached = true;
              }
            });
          }

          if(value.completed_img && value.completed_image != "img/original/missing.png") {
            ImgCache.isCached(value.completed_img, function(src,is_cached) {
              if(!is_cached) {
                ImgCache.cacheFile(value.completed_image);
                console.log('cached image: ' + value.completed_image);
                $localStorage.traipseData.locations[key].completedImageCached = true;
              }
            });
          }
        });
      });
    },
    locationAvailability: function(locationId) {
      var day_names = ['Sun','Mon','Tues','Wed','Thurs','Fri','Sat'];

      // produce availability text block from array data
      var parseTime = function(t) {
        var suffix;
        var parts = t.split(':');
        parts[0] = parseInt(parts[0]);
        if(parts[0] >= 12) {
          suffix = "PM";
        } else {
          suffix = "AM";
        }
        if(parts[0] > 12) {
          parts[0] = parts[0]-12;
        }
        if(parts[0] == 0) {
          parts[0] = 12;
        }
        return parts[0].toString()+":"+parts[1]+suffix;
      };

      // turns the availability data arrays into human-friendly text!
      var generateAvailability = function(avail) {
        var consolidated = [];//for collapsing days/hours into something good for presentation
    
        //subroutine for updating the consolidated array...
        function updateConsolidated(day,times) {
          //add this day/time set to consolidated, either as new 
          //or update existing
          for(var i=0;i<consolidated.length;i++) {
            //JSON.stringify hack to check array equality will work in this case,
            //but isn't a good general practice!
            if(JSON.stringify(consolidated[i].times) == JSON.stringify(times)) {
              consolidated[i].days.push(day);
              consolidated[i].days.sort();
              return;//stop now
            }
          }
          //not found, so add
          consolidated.push({times: times, days: [day]});
        }
    
        for(var i=0;i<avail.length;i++) {
          updateConsolidated(avail[i][0],avail[i].slice(1));
        }
    
        // sort into day-of-week order based on first day in each element
        consolidated.sort(function(a,b) {
          if(a.days[0] < b.days[0]) return -1;
          if(a.days[0] > b.days[0]) return 1;
          return 0;
        });
    
        // now collapse again based on *days*
        var to_remove = [];
        for(var i=consolidated.length-1; i>0; i--) {
          if(consolidated[i-1] && (JSON.stringify(consolidated[i].days) == JSON.stringify(consolidated[i-1].days))) {
            // collapse together
            consolidated[i-1].times = consolidated[i-1].times.concat(consolidated[i].times);
            to_remove.push(i);
          }
        }
    
        // finally, splice out extra elements
        for(var i=0; i<to_remove.length; i++) {
          consolidated.splice(to_remove[i],1);
        }
    
        // final out text var
        var out = "";
        for(var i=0;i<consolidated.length;i++) {
          var last_day = -999;
          for(var j=0;j<consolidated[i].days.length;j++) {
            var day = consolidated[i].days[j];
            // make day text
            if(j==0) { //start
              out = out + day_names[day] + "-"; //ASSUMES next day will be sequential to start
            } else if(day == last_day+1) {
              //nothing
            } else { 
              //var out_save = out.substring(0,out.length-1);
              out = out + day_names[consolidated[i].days[j-1]] + "," + day_names[day] + "-"; //not sequential, remove '-' and replace with ',<next_day>-'
            }
            last_day = day;
          }
    
          //if last day was sequential, add to out (after '-')
          if(consolidated[i].days[consolidated[i].days.length-2] == last_day-1) {
            out = out + day_names[consolidated[i].days[consolidated[i].days.length-1]];
          } else {
            //remove trailing '-'
            out = out.substring(0,out.length-1);
          }

          out = out + ": ";
    
          //parse times
          for(var j=0;j<consolidated[i].times.length;j++) {
            out = out + parseTime(consolidated[i].times[j]);
            if(j%2 == 1) {
              out = out + ", ";
            } else {
              out = out+"-";
            }
          }

          //remove trailing ", "
          out = out.substring(0,out.length-2);
          //add ; to separate next day
          out = out + "; ";
        }
    
        //remove trailing "; "
        out = out.substring(0,out.length-2);
    
        return out;
      };

      if($localStorage.locationIdMap[locationId] && typeof $localStorage.locationIdMap[locationId].availability == 'object') {
        return generateAvailability($localStorage.locationIdMap[locationId].availability);
      } else {
        return false;
      }
    }
  };
})

// --------------------------------------------------------------------------

.factory('MyData', function($localStorage, $http, $q, Constants) {
  var setupUnsentData = function(){
    console.log('setup unsent data');
    $localStorage.unsentData = {
      tours: [],
      locations: [],
      hints: [],
      submissions: []
    }
  }
  if (!$localStorage.unsentData){
    setupUnsentData();
  }

  return {
    all: function() {
      if ($localStorage.myData){
        return $localStorage.myData;
      }
      else {
        var myData = {
          tours: [],
          locations: [],
          hints: [],
          challenges: [],
          points: 0,
          bonusHints: []
        };
        return myData;
      }
    },
    loadData: function() {
      var deferred = $q.defer();

      if ($localStorage.accountData && $localStorage.accountData.email){
        console.log('get user data for ' + $localStorage.accountData.email);
        $http.get(Constants.serverUrl + 'api/v1/methods/player_data', {params:{email: $localStorage.accountData.email, user_token: $localStorage.accountData.authToken}}).
          success(function(data, status, headers, config) {
            // get data from server and replace local data
            $localStorage.myData = data.myData;
            $localStorage.myData.bonusHints = [];

            deferred.resolve($localStorage.myData);
          }).
          error(function(data, status, headers, config) {
            deferred.reject(data);
          });
      }
      else {
        deferred.reject('not logged in');
      }
      return deferred.promise;
    },
    resetData: function() {
      delete $localStorage.myData;
      delete $localStorage.unsentData;
    },
    addTour: function(tourId) {
      var deferred = $q.defer();

      if ($localStorage.myData.tours.indexOf(tourId) == -1) {
        $localStorage.myData.tours.push(tourId);

        console.log('sending tours to the server');
        $http.post(Constants.serverUrl + 'api/v1/methods/tours', {ids: $localStorage.myData.tours, email: $localStorage.accountData.email, user_token: $localStorage.accountData.authToken}).
          success(function(data, status, headers, config) {
            console.log('user tours updated on server');
            deferred.resolve(true);
          }).
          error(function(data, status, headers, config) {
            console.log('user tours failed to update on server');
            if (!$localStorage.unsentData){
              setupUnsentData();
            }

            if ($localStorage.unsentData.tours.indexOf(tourId) == -1) {
              $localStorage.unsentData.tours.push(tourId);
              console.log('added tour to unsent data', tourId);
            }
            deferred.resolve(true);
          });
      }
      else {
        deferred.reject(false);
      }
      return deferred.promise;
    },
    addLocation: function(locationId) {
      var deferred = $q.defer();

      if ($localStorage.myData.locations.indexOf(locationId) == -1) {
        $localStorage.myData.locations.push(locationId);

        console.log('sending locations to the server');
        $http.post(Constants.serverUrl + 'api/v1/methods/locations', {ids: $localStorage.myData.locations, email: $localStorage.accountData.email, user_token: $localStorage.accountData.authToken}).
          success(function(data, status, headers, config) {
            console.log('user locations updated on server');
            deferred.resolve(true);
          }).
          error(function(data, status, headers, config) {
            console.log('user locations failed to update on server');
            if (!$localStorage.unsentData){
              setupUnsentData();
            }

            if ($localStorage.unsentData.locations.indexOf(locationId) == -1) {
              $localStorage.unsentData.locations.push(locationId);
              console.log('added location to unsent data', locationId);
            }
            deferred.resolve(true);
          });
      }
      else {
        deferred.reject(false);
      }
      return deferred.promise;
    },
    addHint: function(hintId) {
      var deferred = $q.defer();

      if ($localStorage.myData.hints.indexOf(hintId) == -1) {
        $localStorage.myData.hints.push(hintId);

        console.log('sending hints to the server');
        $http.post(Constants.serverUrl + 'api/v1/methods/hints', {ids: $localStorage.myData.hints, email: $localStorage.accountData.email, user_token: $localStorage.accountData.authToken}).
          success(function(data, status, headers, config) {
            console.log('user hints updated on server');
            deferred.resolve(true);
          }).
          error(function(data, status, headers, config) {
            console.log('user hints failed to update on server');
            if (!$localStorage.unsentData){
              setupUnsentData();
            }

            if ($localStorage.unsentData.hints.indexOf(hintId) == -1) {
              $localStorage.unsentData.hints.push(hintId);
              console.log('added hint to unsent data', hintId);
            }
            deferred.resolve(true);
          });
      }
      else {
        deferred.reject(false);
      }
      return deferred.promise;
    },
    addChallenge: function(challengeId) {
      var deferred = $q.defer();
      if ($localStorage.myData.challenges.indexOf(challengeId) == -1) {
        $localStorage.myData.challenges.push(challengeId);
        deferred.resolve(true);
      }
      else {
        deferred.resolve(false);
      }
      return deferred.promise;
    },
    addPoints: function(points) {
      if ($localStorage.myData.points){
        $localStorage.myData.points = $localStorage.myData.points + points;
      }
      else {
        $localStorage.myData.points = points
      }
    },
    addBonusHint: function(hintId) {
      var deferred = $q.defer();
      // added as a request to give it a scratch off feel, is redundant to hints
      if ($localStorage.myData.bonusHints.indexOf(hintId) == -1) {
        $localStorage.myData.bonusHints.push(hintId);
        deferred.resolve(true);
      }
      return deferred.promise;
    },
    submitAnswer: function(submissionText, challenge) {
      var deferred = $q.defer();
      
      $http.post(Constants.serverUrl + 'api/v1/methods/answers', {challenge_id: challenge.id, body: submissionText, email: $localStorage.accountData.email, user_token: $localStorage.accountData.authToken}).
        success(function(data, status, headers, config) {
          console.log('user answer updated on server ' + challenge.id);
          deferred.resolve(data);
        }).
        error(function(data, status, headers, config) {
          console.log('user answer failed to update on server ' + challenge.id + ', ' + submissionText);

          if (!$localStorage.unsentData){
            setupUnsentData();
          }

          var submission = {id: challenge.id, body: submissionText};
          $localStorage.unsentData.submissions.push(submission);

          deferred.resolve(true);
        });
      
      return deferred.promise;
    },
    submitRating: function(locationId, rating){
      var deferred = $q.defer();

      $http.post(Constants.serverUrl + 'api/v1/methods/ratings', {location_id: locationId, stars: rating, email: $localStorage.accountData.email, user_token: $localStorage.accountData.authToken}).
        success(function(data, status, headers, config) {
          console.log('user rating updated on server ' + locationId);
          deferred.resolve(data);
        }).
        error(function(data, status, headers, config) {
          console.log('user rating failed to update on server ' + locationId);
          deferred.reject(data);
        });

      return deferred.promise;
    },
    anyUnsentData: function() {
      console.log('unsent data?', $localStorage.unsentData);

      var unsentData = $localStorage.unsentData;

      if ($localStorage.unsentData && (($localStorage.unsentData.tours.length > 0)||($localStorage.unsentData.locations > 0)||($localStorage.unsentData.hints.length > 0)||($localStorage.unsentData.submissions.length > 0))){
        console.log('yes');
        return true;
      }
      else {
        console.log('no');
        return false;
      }
    },
    sendUnsentData: function() {
      if ($localStorage.unsentData){
        if ($localStorage.unsentData.tours.length > 0) {
          $http.post(Constants.serverUrl + 'api/v1/methods/tours', {ids: $localStorage.myData.tours, email: $localStorage.accountData.email, user_token: $localStorage.accountData.user_token}).
            success(function(data, status, headers, config) {
              console.log('user tours updated on server');
              $localStorage.unsentData.tours = [];
            }).
            error(function(data, status, headers, config) {
              console.log('user tours failed to update on server');
            });
        }

        if ($localStorage.unsentData.locations.length > 0) {
          $http.post(Constants.serverUrl + 'api/v1/methods/locations', {ids: $localStorage.myData.locations, email: $localStorage.accountData.email, user_token: $localStorage.accountData.user_token}).
            success(function(data, status, headers, config) {
              console.log('user locations updated on server');
              $localStorage.unsentData.locations = [];
            }).
            error(function(data, status, headers, config) {
              console.log('user locations failed to update on server');
            });
        }

        if ($localStorage.unsentData.hints.length > 0) {
          $http.post(Constants.serverUrl + 'api/v1/methods/hints', {ids: $localStorage.myData.hints, email: $localStorage.accountData.email, user_token: $localStorage.accountData.user_token}).
            success(function(data, status, headers, config) {
              console.log('user hints updated on server');
              $localStorage.unsentData.hints = [];
            }).
            error(function(data, status, headers, config) {
              console.log('user hints failed to update on server');
            });

        }

        if ($localStorage.unsentData.submissions.length > 0) {
          for (var i = 0; i < $localStorage.unsentData.submissions.length; i++) {

            var unsentSubmission = $localStorage.unsentData.submissions[i];

            $http.post(Constants.serverUrl + 'api/v1/methods/answers', {challenge_id: unsentSubmission.id, body: unsentSubmission.body, email: $localStorage.email, user_token: $localStorage.user_token}).
              success(function(data, status, headers, config) {
                i--;

                console.log('user answer updated on server');
                console.log(unsentSubmission);
                console.log($localStorage.unsentData.submissions);
                console.log(i);
                $localStorage.unsentData.submissions.splice(i, 1);
              }).
              error(function(data, status, headers, config) {
                console.log('user answer failed to update on server');
              });

          }
        }

      }
      else {
        console.log('no unsent data to sync');
      }
      
    } // end send unsent data
  };
})

// --------------------------------------------------------------------------

.factory('AccountData', function($localStorage, $http, $q, Constants) {

  var identifyOnMixpanel = function(){
    mixpanel.identify($localStorage.accountData.email);
    mixpanel.people.set({
      "$email": $localStorage.accountData.email
    });
  };

  return {
    all: function() {
      if ($localStorage.accountData && $localStorage.accountData.email){
        identifyOnMixpanel();
        return $localStorage.accountData;
      }
      else {
        accountData = {
          email: null,
          authToken: null
        };
        return accountData;
      }
    },
    login: function(email, password) {
      var deferred = $q.defer();
      console.log('start login');

      $http.post(Constants.serverUrl + 'api/v1/users/log_in', { email: email, password: password }).
        success(function(data, status, headers, config) {
          $localStorage.accountData = {
            email: email,
            authToken: data.user_token
          };
          
          identifyOnMixpanel();
          mixpanel.track("logged in");

          console.log('logged in');
          deferred.resolve($localStorage.accountData);
        }).
        error(function(data, status, headers, config) {
          var errorMessage = {
            title: 'Error',
            msg: 'Something went wrong. Please try again.'
          };

          // offline
          if (status == 0) {
            errorMessage.title = 'No connection';
            errorMessage.msg = 'Sorry! Could not connect to the login server, please try again later';
          }
          // unauthorized
          else if (status == 401) {
            errorMessage.title = 'Incorrect';
            errorMessage.msg = 'Incorrect email / password combination';
          }

          console.log('error logging in');
          deferred.reject(errorMessage);
        });

      return deferred.promise;
    },
    googleLogin: function(user_data) {
      var deferred = $q.defer();
      console.log('start GOOGLE login');

      //get the idToken param out of user_data
      var post_data = {
        id_token: user_data.idToken,
        email: user_data.email,
        platform: (device && device.platform) ? device.platform : 'web'
      };

      console.log('-->going to send:');
      console.log(post_data);

      $http.post(Constants.serverUrl + 'api/users/google_id_token', post_data).
        success(function(data, status, headers, config) {
          console.log('received server data:');
          console.log(data);
          console.log('STATUS: '+status);
          $localStorage.accountData = {
            email: user_data.email,
            authToken: data.user_token
          };
          identifyOnMixpanel();
          mixpanel.track("logged in");

          console.log('logged in');
          deferred.resolve($localStorage.accountData);
        }).
        error(function(data, status, headers, config) {
          var errorMessage = {
            title: 'Error',
            msg: 'Something went wrong. Please try again.'
          };

          // offline
          if (status == 0) {
            errorMessage.title = 'No connection';
            errorMessage.msg = 'Sorry! Could not connect to the login server, please try again later';
          }
          // unauthorized
          else if (status == 401) {
            errorMessage.title = 'Incorrect';
            errorMessage.msg = 'Incorrect email / password combination';
          }

          console.log('error logging in');
          deferred.reject(errorMessage);
        });
      
      return deferred.promise;
    },
    facebookLogin: function(user_data) {
      var deferred = $q.defer();
      console.log('start FACEBOOK login');
      
      //get the access_token param out of user_data
      var post_data = {
        access_token: user_data.authResponse.accessToken,
        email: user_data.email,
        platform: (device && device.platform) ? device.platform : 'web'
      };

      $http.post(Constants.serverUrl + 'api/users/facebook_access_token', post_data).
        success(function(data, status, headers, config) {
          console.log('received server data:');
          console.log(data);
          console.log('STATUS: '+status);
          $localStorage.accountData = {
            email: user_data.email,
            authToken: data.user_token
          };
          identifyOnMixpanel();
          mixpanel.track("logged in");

          console.log('logged in');
          deferred.resolve($localStorage.accountData);
        }).
        error(function(data, status, headers, config) {
          var errorMessage = {
            title: 'Error',
            msg: 'Something went wrong. Please try again.'
          };

          // offline
          if (status == 0) {
            errorMessage.title = 'No connection';
            errorMessage.msg = 'Sorry! Could not connect to the login server, please try again later';
          }
          // unauthorized
          else if (status == 401) {
            errorMessage.title = 'Incorrect';
            errorMessage.msg = 'Incorrect email / password combination';
          }

          console.log('error logging in');
          deferred.reject(errorMessage);
        });
      
      return deferred.promise;
    },
    register: function(name, email, password) {
      var deferred = $q.defer();
      console.log('start registration');

      $http.post(Constants.serverUrl + 'api/v1/users/register', {name: name, email: email, password: password}).
        success(function(data, status, headers, config) {
          // custom error msg (ex: email taken)
          if (data.success == false) {
            var msg = data.errors[0];
            for (var i = 1; i < data.errors.length; i++) {
              msg = msg + ', ' + (data.errors[i]);
            }

            console.log('error registering');
            deferred.reject({ title: 'Error', msg: msg });
          }

          // true success
          else {
            $localStorage.accountData = {
              email: email,
              authToken: data.user_token
            };

            identifyOnMixpanel();
            mixpanel.track("new registration");
            
            console.log('registered and logged in');
            deferred.resolve($localStorage.accountData);
          }

        }).
        error(function(data, status, headers, config) {
          var errorMessage = {
            title: 'Error',
            msg: 'Something went wrong. Please try again.'
          };
          // offline
          if (status == 0) {
            errorMessage.title = 'No connection';
            errorMessage.msg = 'Sorry! Could not connect to the login server, please try again later';
          }

          // unauthorized
          else if (status == 401) {
            errorMessage.title = 'Incorrect';
            errorMessage.msg = 'Error, unauthorized';
          }

          console.log('error registering');
          deferred.reject(errorMessage);
        });
      return deferred.promise;
    },
    logout: function() {
      var deferred = $q.defer();

      console.log('start logout');
      mixpanel.track("logged out");

      // log out on the server
      $http.delete(Constants.serverUrl + 'api/v1/users/log_out', {params:{email: $localStorage.accountData.email, user_token: $localStorage.accountData.authToken}}).
        success(function(data, status, headers, config) {
          delete $localStorage.accountData;
          $localStorage.myData = {
            tours: [],
            locations: [],
            hints: [],
            challenges: [],
            points: 0,
            bonusHints: []
          };
          deferred.resolve('logged out of server and cleared auth locally');
        }).
        error(function(data, status, headers, config) {
          delete $localStorage.accountData;
          $localStorage.myData = {
            tours: [],
            locations: [],
            hints: [],
            challenges: [],
            points: 0,
            bonusHints: []
          };
          deferred.resolve('not logged out of server but cleared auth locally');
        });

      return deferred.promise;
    }
  };
})

;
